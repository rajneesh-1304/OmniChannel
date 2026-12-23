import { Migration } from '@mikro-orm/migrations';

export class Migration20261223000000_Init extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table if not exists "users" (
        "id" serial primary key,
        "uuid" uuid not null,
        "email" varchar(255) not null,
        "first_name" varchar(255) not null,
        "last_name" varchar(255) null,
        "password_hash" varchar(255) null,
        "status" text not null default 'ACTIVE',
        "bio" text null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz null,
        constraint "users_uuid_unique" unique ("uuid"),
        constraint "users_email_unique" unique ("email"),
        constraint "users_status_check" check ("status" in ('ACTIVE', 'INACTIVE', 'SUSPENDED'))
      );
    `);

    this.addSql(`
      create table if not exists "organization" (
        "id" serial primary key,
        "uuid" varchar(255) not null,
        "name" varchar(255) not null,
        "slug" varchar(255) not null,
        "logo_url" varchar(255) null,
        "status" text not null default 'ACTIVE',
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz null,
        constraint "organization_uuid_unique" unique ("uuid"),
        constraint "organization_name_unique" unique ("name"),
        constraint "organization_slug_unique" unique ("slug"),
        constraint "organization_status_check" check ("status" in ('ACTIVE', 'INACTIVE', 'SUSPENDED'))
      );
    `);

    this.addSql(`
      create table if not exists "connected_accounts" (
        "id" serial primary key,
        "uuid" uuid not null,
        "user_id" int not null,
        "provider" text not null,
        "provider_account_id" varchar(255) not null,
        "account_name" varchar(255) not null,
        "account_email" varchar(255) not null,
        "status" text not null default 'disconnected',
        "last_synced_at" timestamptz null,
        "created_at" timestamptz not null default now(),
        "updated_at" timestamptz null,
        constraint "connected_accounts_uuid_unique" unique ("uuid"),
        constraint "connected_accounts_provider_provider_account_id_unique" unique ("provider", "provider_account_id"),
        constraint "connected_accounts_provider_check" check ("provider" in ('gmail', 'whatsapp', 'instagram', 'facebook', 'telegram', 'linkedin', 'twitter')),
        constraint "connected_accounts_status_check" check ("status" in ('connected', 'disconnected', 'expired', 'error'))
      );
    `);

    this.addSql(`
      create table if not exists "notification" (
        "id" uuid not null,
        "uuid" varchar(255) not null,
        "user_id" int not null,
        "connected_account_id" varchar(255) not null,
        "title" varchar(255) not null,
        "content" text not null,
        "sender_name" varchar(255) not null,
        "sender_identifier" varchar(255) not null,
        "notification_type" varchar(255) not null,
        "is_read" boolean not null default false,
        "received_at" timestamptz not null default now(),
        "created_at" timestamptz not null default now(),
        primary key ("id"),
        constraint "notification_uuid_unique" unique ("uuid")
      );
    `);

    this.addSql(`
      create index if not exists "connected_accounts_user_id_created_at_idx"
        on "connected_accounts" ("user_id", "created_at" desc);
    `);

    this.addSql(`
      create index if not exists "notification_user_id_received_at_id_idx"
        on "notification" ("user_id", "received_at" desc, "id" desc);
    `);
  }

  override async down(): Promise<void> {
    this.addSql('drop table if exists "notification";');
    this.addSql('drop table if exists "connected_accounts";');
    this.addSql('drop table if exists "organization";');
    this.addSql('drop table if exists "users";');
  }
}
