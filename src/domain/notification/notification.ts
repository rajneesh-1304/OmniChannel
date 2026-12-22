import { v4 as generateUuid } from "uuid"

export class Notification {
    id: string;
    uuid: string;
    userId: number;
    connectedAccountId: string;
    title: string;
    content: string;
    senderName: string;
    senderIdentifier: string;
    notificationType: string;
    isRead: boolean;
    receivedAt: Date;
    createdAt: Date;

    constructor() {
        this.uuid = generateUuid();
    }
}