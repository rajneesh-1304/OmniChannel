import { Provider } from "./enum/provider";
import { v4 as generateUuid } from "uuid";

export class ConnectedAccount { 
    id: number;
    uuid: string;
    userId: number;
    provider: Provider;
    providerAccountId: string;
    accountName: string;
    accountEmail: string;
    status: string;
    lastSyncedAt: Date;
    createdAt: Date;
    updatedAt: Date;
    
    constructor(){
        this.uuid = generateUuid();
    }
}