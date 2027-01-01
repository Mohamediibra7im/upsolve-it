import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import { InjectModel } from '@nestjs/mongoose';
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { Model, Types } from 'mongoose';
import { WebSocket, WebSocketServer } from 'ws';
import { allowedOrigins } from '../../common/http/configure-http';
import { AuthService } from '../auth/auth.service';
import { User, UserDocument } from '../auth/schemas/user.schema';
import {
  Friendship,
  FriendshipDocument,
} from '../friends/schemas/friendship.schema';

export const PRESENCE_PATH = '/api/presence';
/** Open tabs and devices of one account. Each socket costs memory. */
export const SOCKETS_PER_ACCOUNT = 20;

type Live = WebSocket & { alive?: boolean };

/**
 * Who is online: an account is online while it holds an open socket.
 * Changes are pushed to that account's connected friends and to connected
 * admins, and to nobody else. The same socket carries what other modules
 * `send` to an account: a room tells its members here that it changed.
 *
 * ponytail: the session is checked when the socket opens, not after. Admin
 * lock, sign-out, delete and role change close it; a password change does
 * not, so that socket lives until its tab reloads. Close it there too if
 * that ever matters.
 *
 * ponytail: the list lives in this process's memory, which is right while one
 * API process runs. Running two at once needs a relay between them (MongoDB
 * change streams or Redis): without it a room's message would only reach the
 * members whose socket is on the process that handled the change.
 */
@Injectable()
export class PresenceService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(PresenceService.name);
  /** An entry with no sockets is an account inside its grace period. */
  private readonly sockets = new Map<string, Set<Live>>();
  private readonly admins = new Set<string>();
  private readonly wss = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
  });
  private origins = new Set<string>();
  private server?: Server;
  private keepAlive?: NodeJS.Timeout;
  /** A reload or a flaky network reconnects within this; it is not "offline". */
  graceMs = 5_000;

  constructor(
    private readonly host: HttpAdapterHost,
    private readonly config: ConfigService,
    private readonly auth: AuthService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Friendship.name)
    private readonly friendshipModel: Model<FriendshipDocument>,
  ) {}

  onApplicationBootstrap() {
    this.origins = allowedOrigins(this.config);
    // No HTTP server when a test builds the module without an application.
    this.server = this.host.httpAdapter?.getHttpServer() as Server | undefined;
    this.server?.on('upgrade', this.onUpgrade);
    // Drops connections that died without saying so, and keeps live ones
    // from being cut by a proxy for sitting idle.
    this.keepAlive = setInterval(() => {
      for (const ws of this.wss.clients as Set<Live>) {
        if (ws.alive === false) ws.terminate();
        else {
          ws.alive = false;
          ws.ping();
        }
      }
    }, 30_000);
    this.keepAlive.unref();
  }

  onModuleDestroy() {
    clearInterval(this.keepAlive);
    this.server?.off('upgrade', this.onUpgrade);
    for (const ws of this.wss.clients) ws.terminate();
  }

  isOnline(userId: string) {
    return this.sockets.has(String(userId));
  }

  /** Sends a message to every open socket of these accounts, and to no other. */
  send(userIds: Iterable<string>, message: object) {
    const text = JSON.stringify(message);
    for (const id of userIds)
      for (const ws of this.sockets.get(id) ?? [])
        if (ws.readyState === WebSocket.OPEN) ws.send(text);
  }

  /** Closes an account's sockets: it was locked, signed out or deleted. */
  kick(userId: string) {
    for (const ws of this.sockets.get(String(userId)) ?? []) ws.close(4401);
  }

  private readonly onUpgrade = (
    req: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) => {
    // A connection reset before `ws` takes over would otherwise raise an
    // error nobody listens for, which ends the process.
    socket.on('error', () => socket.destroy());
    void this.accept(req, socket, head).catch((err) => {
      this.logger.warn(`Presence handshake failed: ${String(err)}`);
      socket.destroy();
    });
  };

  private async accept(req: IncomingMessage, socket: Duplex, head: Buffer) {
    const refuse = (status: string) =>
      socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    if (req.url?.split('?')[0] !== PRESENCE_PATH)
      return refuse('404 Not Found');
    // The session is a cookie, which a browser sends from any site, so the
    // page opening the socket has to be one of ours.
    if (!req.headers.origin || !this.origins.has(req.headers.origin))
      return refuse('403 Forbidden');
    const token = /(?:^|;\s*)accessToken=([^;]+)/.exec(
      req.headers.cookie ?? '',
    )?.[1];
    const user = await this.auth.getUserFromAuthHeader(undefined, token);
    if (!user) return refuse('401 Unauthorized');
    if ((this.sockets.get(String(user._id))?.size ?? 0) >= SOCKETS_PER_ACCOUNT)
      return refuse('429 Too Many Requests');

    this.wss.handleUpgrade(req, socket, head, (ws: Live) =>
      this.join(String(user._id), user.role === 'admin', ws),
    );
  }

  private join(userId: string, admin: boolean, ws: Live) {
    ws.on('pong', () => (ws.alive = true));
    ws.on('error', () => ws.terminate());
    ws.on('close', () => this.leave(userId, ws));
    if (admin) this.admins.add(userId);
    else this.admins.delete(userId);

    const open = this.sockets.get(userId);
    if (open) {
      open.add(ws);
      return;
    }
    this.sockets.set(userId, new Set([ws]));
    void this.announce(userId, true);
  }

  private leave(userId: string, ws: Live) {
    const open = this.sockets.get(userId);
    open?.delete(ws);
    if (!open || open.size > 0) return;
    setTimeout(() => {
      if (this.sockets.get(userId)?.size !== 0) return;
      this.sockets.delete(userId);
      this.admins.delete(userId);
      void this.announce(userId, false);
    }, this.graceMs).unref();
  }

  /** Records the moment and tells the people allowed to know. */
  private async announce(userId: string, online: boolean) {
    try {
      const lastSeenAt = new Date();
      const id = new Types.ObjectId(userId);
      const [, pairs] = await Promise.all([
        // Stamped on arrival too: a restart forgets who was connected
        // without ever seeing them leave.
        this.userModel.updateOne(
          { _id: id },
          { $set: { lastSeenAt } },
          { timestamps: false },
        ),
        this.friendshipModel
          .find({ $or: [{ userLower: id }, { userHigher: id }] })
          .limit(500)
          .lean(),
      ]);
      const audience = new Set(this.admins);
      for (const p of pairs)
        audience.add(
          String(p.userLower) === userId
            ? String(p.userHigher)
            : String(p.userLower),
        );
      audience.delete(userId);

      this.send(audience, { userId, online, lastSeenAt });
    } catch (err) {
      this.logger.warn(`Presence announce failed: ${String(err)}`);
    }
  }
}
