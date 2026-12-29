import { Logger } from '@nestjs/common';
import { RemindersService } from './reminders.service';

const HOUR_MS = 60 * 60 * 1000;

describe('RemindersService timer', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('logs a run the database broke instead of stopping the API', async () => {
    jest.useFakeTimers();
    const error = jest.spyOn(Logger.prototype, 'error').mockReturnValue();
    const down = new Error('connection to the database was lost');
    // Mail is set up and this is not a test run, so the timer starts.
    const settings: Record<string, string> = {
      SMTP_EMAIL: 'a@example.com',
      SMTP_PASSWORD: 'x',
    };
    const service = new RemindersService(
      { get: (key: string) => settings[key] } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    // Neither is what this is about: the hourly run is.
    jest
      .spyOn(service as any, 'adoptReminderAddresses')
      .mockResolvedValue(undefined);
    jest.spyOn(service, 'sendDueReminders').mockRejectedValue(down);

    service.onModuleInit();
    await jest.advanceTimersByTimeAsync(HOUR_MS);
    service.onModuleDestroy();

    expect(error).toHaveBeenCalledWith(expect.any(String), down);
  });
});
