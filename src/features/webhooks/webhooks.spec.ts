import * as crypto from 'node:crypto';

let uuidCounter = 0;
jest.mock('uuid', () => ({
  v4: () =>
    `00000000-0000-4000-8000-${String(++uuidCounter).padStart(12, '0')}`,
}));
jest.mock('@mikro-orm/core', () => ({
  EntityManager: class EntityManager {},
}));
import { EntityManager } from '@mikro-orm/core';
import { ConnectedAccount } from '../../domain/connected-accounts/connected-accounts';
import { Provider } from '../../domain/connected-accounts/enum/provider';
import { Notification } from '../../domain/notification/notification';
import { MetaWebhookAdapter } from '../../infrastructure/webhooks/meta-webhook.adapter';
import { GmailWebhookAdapter } from '../../infrastructure/webhooks/gmail-webhook.adapter';
import { LinkedInWebhookAdapter } from '../../infrastructure/webhooks/linkedin-webhook.adapter';
import { TelegramWebhookAdapter } from '../../infrastructure/webhooks/telegram-webhook.adapter';
import { TwitterWebhookAdapter } from '../../infrastructure/webhooks/twitter-webhook.adapter';
import { WebhookSignatureVerifier } from '../../infrastructure/webhooks/webhook-signature.verifier';
import { IngestWebhookEventsCommand } from './ingest-webhook/ingest-webhook.command';
import { IngestWebhookEventsHandler } from './ingest-webhook/ingest-webhook.handler';
import { NotificationStreamService } from './stream-notifications/notification-stream.service';

describe('Webhooks & Ingestion', () => {
  describe('MetaWebhookAdapter', () => {
    const adapter = new MetaWebhookAdapter();

    it('normalizes Facebook page DMs (skipping echo) and comments', () => {
      const events = adapter.fromMeta({
        object: 'page',
        entry: [
          {
            id: 'page_1',
            time: 1700000000,
            messaging: [
              {
                sender: { id: 'user_1' },
                timestamp: 1700000001000,
                message: { mid: 'm1', text: 'Hello' },
              },
              {
                sender: { id: 'page_1' },
                timestamp: 1700000002000,
                message: { mid: 'm2', text: 'Echo', is_echo: true },
              },
            ],
            changes: [
              {
                field: 'feed',
                value: {
                  item: 'comment',
                  verb: 'add',
                  comment_id: 'c1',
                  from: { id: 'user_2', name: 'Alice' },
                  message: 'Nice post!',
                },
              },
            ],
          },
        ],
      });

      expect(events).toEqual([
        {
          id: 'facebook:m1',
          platform: 'facebook',
          type: 'message',
          accountId: 'page_1',
          from: { id: 'user_1', name: null },
          text: 'Hello',
          at: 1700000001000,
        },
        {
          id: 'facebook:c1',
          platform: 'facebook',
          type: 'comment',
          accountId: 'page_1',
          from: { id: 'user_2', name: 'Alice' },
          text: 'Nice post!',
          at: 1700000000000,
        },
      ]);
    });

    it('normalizes WhatsApp Business messages', () => {
      const events = adapter.fromMeta({
        object: 'whatsapp_business_account',
        entry: [
          {
            changes: [
              {
                value: {
                  metadata: { phone_number_id: 'wa_phone_1' },
                  contacts: [{ wa_id: '15551234', profile: { name: 'Bob' } }],
                  messages: [
                    {
                      id: 'wamid_1',
                      from: '15551234',
                      type: 'text',
                      timestamp: '1700000005',
                      text: { body: 'Hi there' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      });

      expect(events).toEqual([
        {
          id: 'whatsapp:wamid_1',
          platform: 'whatsapp',
          type: 'message',
          accountId: 'wa_phone_1',
          from: { id: '15551234', name: 'Bob' },
          text: 'Hi there',
          at: 1700000005000,
        },
      ]);
    });
  });

  describe('TelegramWebhookAdapter', () => {
    const adapter = new TelegramWebhookAdapter();

    it('normalizes Telegram message updates for a scoped bot account', () => {
      const events = adapter.fromTelegram(
        {
          message: {
            message_id: 42,
            date: 1700000010,
            text: 'Ping',
            chat: { id: 999 },
            from: { id: 111, first_name: 'Jane' },
          },
        },
        'bot-uuid-1',
      );

      expect(events).toEqual([
        {
          id: 'telegram:bot-uuid-1:999:42',
          platform: 'telegram',
          type: 'message',
          accountId: 'bot-uuid-1',
          from: { id: '111', name: 'Jane' },
          text: 'Ping',
          at: 1700000010000,
        },
      ]);
    });
  });

  describe('WebhookSignatureVerifier', () => {
    const verifier = new WebhookSignatureVerifier();

    it('verifies Meta HMAC-SHA256 signatures with comma-separated secrets', () => {
      const body = Buffer.from(JSON.stringify({ hello: 'world' }));
      const sig =
        'sha256=' +
        crypto.createHmac('sha256', 'secret_two').update(body).digest('hex');

      expect(
        verifier.verifyMetaSignature(body, sig, 'secret_one,secret_two'),
      ).toBe(true);
      expect(
        verifier.verifyMetaSignature(
          body,
          'sha256=bad',
          'secret_one,secret_two',
        ),
      ).toBe(false);
    });

    it('verifies Telegram secret and Basic Auth password', () => {
      expect(verifier.verifyTelegramSecret('my-secret', 'my-secret')).toBe(
        true,
      );
      expect(verifier.verifyTelegramSecret('wrong', 'my-secret')).toBe(false);

      const authHeader =
        'Basic ' + Buffer.from('admin:pass:with:colons').toString('base64');
      expect(
        verifier.verifyBasicAuthPassword(authHeader, 'pass:with:colons'),
      ).toBe(true);
      expect(verifier.verifyBasicAuthPassword(authHeader, 'wrong')).toBe(false);
    });

    it('verifies Gmail Pub/Sub, LinkedIn HMAC, and Twitter CRC/HMAC signatures', () => {
      expect(verifier.verifyGmailPubSubToken('pubsub-tok', 'pubsub-tok')).toBe(
        true,
      );
      expect(verifier.verifyGmailPubSubToken('bad', 'pubsub-tok')).toBe(false);

      const liChallenge = verifier.computeLinkedInChallengeResponse(
        'code123',
        'li-secret',
      );
      expect(liChallenge).toBe(
        crypto
          .createHmac('sha256', 'li-secret')
          .update('code123')
          .digest('hex'),
      );

      const body = Buffer.from(JSON.stringify({ ok: true }));
      const liSig =
        'hmacsha256=' +
        crypto.createHmac('sha256', 'li-secret').update(body).digest('hex');
      expect(verifier.verifyLinkedInSignature(body, liSig, 'li-secret')).toBe(
        true,
      );
      expect(verifier.verifyLinkedInSignature(body, 'bad', 'li-secret')).toBe(
        false,
      );

      const crc = verifier.computeTwitterCrcResponse('crc_1', 'tw-secret');
      expect(crc).toBe(
        'sha256=' +
          crypto
            .createHmac('sha256', 'tw-secret')
            .update('crc_1')
            .digest('base64'),
      );

      const twSig =
        'sha256=' +
        crypto.createHmac('sha256', 'tw-secret').update(body).digest('base64');
      expect(verifier.verifyTwitterSignature(body, twSig, 'tw-secret')).toBe(
        true,
      );
      expect(verifier.verifyTwitterSignature(body, 'bad', 'tw-secret')).toBe(
        false,
      );
    });
  });

  describe('GmailWebhookAdapter', () => {
    it('decodes Pub/Sub base64 push payloads into normalized email events', () => {
      const adapter = new GmailWebhookAdapter();
      const data = Buffer.from(
        JSON.stringify({ emailAddress: 'Alice@Example.com', historyId: 98765 }),
      ).toString('base64');

      const events = adapter.fromGmail({
        message: { data, publishTime: '2026-12-23T10:00:00.000Z' },
      });

      expect(events).toEqual([
        {
          id: 'gmail:alice@example.com:98765',
          platform: 'gmail',
          type: 'email',
          accountId: 'alice@example.com',
          from: { id: 'alice@example.com', name: 'Gmail' },
          text: 'New Gmail activity (historyId: 98765)',
          at: Date.parse('2026-12-23T10:00:00.000Z'),
        },
      ]);
    });
  });

  describe('LinkedInWebhookAdapter', () => {
    it('normalizes LinkedIn organization events and skips self-authored events', () => {
      const adapter = new LinkedInWebhookAdapter();
      const events = adapter.fromLinkedIn({
        elements: [
          {
            eventId: 'li_1',
            organizationId: 'org_100',
            type: 'COMMENT',
            from: { id: 'member_1', name: 'Sam' },
            text: 'Great update!',
            createdAt: 1700000020,
          },
          {
            eventId: 'li_self',
            organizationId: 'org_100',
            from: { id: 'org_100', name: 'Org' },
            text: 'Own reply',
          },
        ],
      });

      expect(events).toEqual([
        {
          id: 'linkedin:li_1',
          platform: 'linkedin',
          type: 'comment',
          accountId: 'org_100',
          from: { id: 'member_1', name: 'Sam' },
          text: 'Great update!',
          at: 1700000020000,
        },
      ]);
    });
  });

  describe('TwitterWebhookAdapter', () => {
    it('normalizes Twitter DMs and mentions while skipping echo messages', () => {
      const adapter = new TwitterWebhookAdapter();
      const events = adapter.fromTwitter({
        for_user_id: 'tw_acc_1',
        users: {
          u_9: { id: 'u_9', name: 'Eve', screen_name: 'eve' },
        },
        direct_message_events: [
          {
            type: 'message_create',
            id: 'dm_1',
            created_timestamp: '1700000030000',
            message_create: {
              sender_id: 'u_9',
              message_data: { text: 'DM hello' },
            },
          },
          {
            type: 'message_create',
            id: 'dm_echo',
            created_timestamp: '1700000031000',
            message_create: {
              sender_id: 'tw_acc_1',
              message_data: { text: 'Echo' },
            },
          },
        ],
        tweet_create_events: [
          {
            id_str: 'tw_10',
            text: '@brand hi!',
            timestamp_ms: '1700000040000',
            user: { id_str: 'u_9', name: 'Eve', screen_name: 'eve' },
          },
        ],
      });

      expect(events).toEqual([
        {
          id: 'twitter:dm:dm_1',
          platform: 'twitter',
          type: 'message',
          accountId: 'tw_acc_1',
          from: { id: 'u_9', name: 'Eve' },
          text: 'DM hello',
          at: 1700000030000,
        },
        {
          id: 'twitter:tweet:tw_10',
          platform: 'twitter',
          type: 'mention',
          accountId: 'tw_acc_1',
          from: { id: 'u_9', name: 'Eve' },
          text: '@brand hi!',
          at: 1700000040000,
        },
      ]);
    });
  });

  describe('IngestWebhookEventsHandler', () => {
    it('deduplicates events, persists notifications for connected accounts, and publishes to stream', async () => {
      const account = new ConnectedAccount();
      account.userId = 7;
      account.provider = Provider.WHATSAPP;
      account.providerAccountId = 'wa_phone_1';

      const existingNotif = new Notification();
      existingNotif.uuid = 'whatsapp:dup';

      const em = {
        find: jest.fn().mockImplementation(async (entity) => {
          if (entity === Notification) {
            return [existingNotif];
          }
          if (entity === ConnectedAccount) {
            return [account];
          }
          return [];
        }),
        persist: jest.fn(),
        flush: jest.fn().mockResolvedValue(undefined),
      } as unknown as EntityManager & {
        find: jest.Mock;
        persist: jest.Mock;
        flush: jest.Mock;
      };

      const streamService = {
        publish: jest.fn(),
      } as unknown as NotificationStreamService & { publish: jest.Mock };

      const handler = new IngestWebhookEventsHandler(em, streamService);

      const stored = await handler.handle(
        new IngestWebhookEventsCommand([
          {
            id: 'whatsapp:dup',
            platform: 'whatsapp',
            type: 'message',
            accountId: 'wa_phone_1',
            from: { id: '1555', name: 'Dup' },
            text: 'Already seen',
            at: 1700000000000,
          },
          {
            id: 'whatsapp:new_1',
            platform: 'whatsapp',
            type: 'message',
            accountId: 'wa_phone_1',
            from: { id: '1555', name: 'Bob' },
            text: 'New message',
            at: 1700000005000,
          },
          {
            id: 'whatsapp:new_1',
            platform: 'whatsapp',
            type: 'message',
            accountId: 'wa_phone_1',
            from: { id: '1555', name: 'Bob' },
            text: 'New message',
            at: 1700000005000,
          },
        ]),
      );

      expect(stored).toHaveLength(1);
      expect(stored[0].id).toBe('whatsapp:new_1');
      expect(em.persist).toHaveBeenCalledTimes(1);
      expect(em.flush).toHaveBeenCalledTimes(1);
      expect(streamService.publish).toHaveBeenCalledWith([
        {
          userId: 7,
          event: {
            ...stored[0],
            accountId: account.uuid,
          },
        },
      ]);
    });

    it('isolates live SSE publishing by userId and prunes dead sockets', () => {
      const em = { find: jest.fn() } as unknown as EntityManager;
      const service = new NotificationStreamService(em);

      const user1Alive = {
        destroyed: false,
        writableEnded: false,
        write: jest.fn(),
        end: jest.fn(),
      };
      const user1Dead = {
        destroyed: true,
        writableEnded: false,
        write: jest.fn(),
        end: jest.fn(),
      };
      const user2Alive = {
        destroyed: false,
        writableEnded: false,
        write: jest.fn(),
        end: jest.fn(),
      };

      service.subscribe(1, user1Alive as never);
      service.subscribe(1, user1Dead as never);
      service.subscribe(2, user2Alive as never);

      service.publish([
        {
          userId: 1,
          event: {
            id: 'whatsapp:1',
            platform: 'whatsapp',
            type: 'message',
            accountId: 'acc-1',
            from: { id: '123', name: 'Sender' },
            text: 'hi user 1',
            at: 1700000000000,
          },
        },
      ]);

      expect(user1Alive.write).toHaveBeenCalledTimes(1);
      expect(user1Dead.write).not.toHaveBeenCalled();
      expect(user2Alive.write).not.toHaveBeenCalled();

      service.onModuleDestroy();
      expect(user1Alive.end).toHaveBeenCalledTimes(1);
    });
  });
});
