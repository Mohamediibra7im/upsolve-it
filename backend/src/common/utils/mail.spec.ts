import type { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import { sendMail } from './mail';

it('sends every email over one kept connection', async () => {
  const send = jest.fn().mockResolvedValue({});
  const create = jest
    .spyOn(nodemailer, 'createTransport')
    .mockReturnValue({ sendMail: send } as never);
  const config = { get: (key: string) => key } as unknown as ConfigService;
  const mail = { subject: 's', text: 't', html: 'h' };

  await sendMail(config, 'a@example.com', mail);
  await sendMail(config, 'b@example.com', mail);

  expect(send).toHaveBeenCalledTimes(2);
  expect(create).toHaveBeenCalledTimes(1);
  expect(create).toHaveBeenCalledWith(expect.objectContaining({ pool: true }));
});
