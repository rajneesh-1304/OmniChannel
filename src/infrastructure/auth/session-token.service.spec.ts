import { ConfigService } from '@nestjs/config';
import { SessionTokenService } from './session-token.service';

describe('SessionTokenService', () => {
  const makeService = (secret?: string) =>
    new SessionTokenService({
      get: jest.fn((key: string) =>
        key === 'AUTH_SECRET' ? secret : undefined,
      ),
    } as unknown as ConfigService);

  it('hashes and verifies passwords asynchronously using scrypt', async () => {
    const service = makeService('test-secret');
    const hash = await service.hashPassword('supersecret');

    await expect(service.verifyPassword('supersecret', hash)).resolves.toBe(
      true,
    );
    await expect(service.verifyPassword('wrongpass', hash)).resolves.toBe(
      false,
    );
    await expect(service.verifyPassword('x'.repeat(200), hash)).resolves.toBe(
      false,
    );
  });

  it('signs and verifies session tokens and rejects expired or tampered tokens', () => {
    const service = makeService('test-secret');
    const token = service.signToken({
      id: 42,
      uuid: 'user-uuid-42',
      email: 'alice@example.com',
    });

    expect(service.verifyToken(token)).toEqual({
      id: 42,
      uuid: 'user-uuid-42',
      email: 'alice@example.com',
    });

    const tampered = token.slice(0, -2) + 'xx';
    expect(service.verifyToken(tampered)).toBeNull();

    const expired = service.signToken(
      { id: 42, uuid: 'user-uuid-42', email: 'alice@example.com' },
      -1000,
    );
    expect(service.verifyToken(expired)).toBeNull();
  });
});
