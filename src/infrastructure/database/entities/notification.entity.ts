import { EntitySchema } from "@mikro-orm/core";
import { Notification } from '../../../domain/notification/notification';

export const NotificationEntity = new EntitySchema<Notification>({
    class: Notification,
    name: 'notification',
    properties: {
        id: {
            type: 'uuid',
            primary: true
        },
        uuid: { 
            type: 'string', 
            unique: true 
        },
        userId: { 
            type: 'number', 
            nullable: false 
        },
        connectedAccountId: { 
            type: 'string', 
            nullable: false 
        },
        title: { 
            type: 'string', 
            nullable: false 
        },
        content: { 
            type: 'string', 
            nullable: false 
        },
        senderName: { 
            type: 'string', 
            nullable: false 
        },
        senderIdentifier: { 
            type: 'string', 
            nullable: false 
        },
        notificationType: { 
            type: 'string', 
            nullable: false 
        },
        isRead: { 
            type: 'boolean', 
            nullable: false 
        },
        receivedAt: { 
            type: 'timestamp', 
            onCreate: () => new Date(),
            nullable: false },
        createdAt: {
            type: "timestamp",
            onCreate: () => new Date(),
            nullable: false,
        }
    }
})