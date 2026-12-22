import { EntitySchema } from "@mikro-orm/core";
import { ConnectedAccount } from "../../../domain/connected-accounts/connected-accounts";
import { AccountStatus } from "../../../domain/connected-accounts/enum/account-status";
import { Provider } from "../../../domain/connected-accounts/enum/provider";

export const ConnectedAccountEntity = new EntitySchema<ConnectedAccount>({
    class: ConnectedAccount,
    name: 'connected_accounts',
    properties: {
        id: {
            type: 'number',
            autoincrement: true,
            primary: true,
        },
        uuid: {
            type: 'uuid',
            unique: true
        },
        userId: {
            type: 'number',
            nullable: false
        },
        provider: {
            type: 'enum',
            enum: true,
            items: () => Provider,
            nullable: false
        },
        providerAccountId: {
            type: 'string',
            nullable: false,
            unique: true
        },
        accountName: {
            type: 'string',
            nullable: false
        },
        accountEmail: {
            type: 'string',
            nullable: false
        },
        status: {
            type: "enum",
            enum: true,
            items: () => AccountStatus,
            nullable: false,
            default: AccountStatus.DISCONNECTED
        },
        lastSyncedAt: {
            type: "timestamp",
            nullable: true
        },
        createdAt: {
            type: "timestamp",
            onCreate: () => new Date(),
            nullable: false,
        },
        updatedAt: {
            type: "timestamp",
            onCreate: () => new Date(),
            onUpdate: () => new Date(),
            nullable: true,
        },
    }
    
})