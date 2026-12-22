import { v4 as generateUuid } from "uuid"
import { ROLE } from "./enum/role";

export class OrganizationMember {
    id:number;
    uuid: string;
    userId:number;
    organizationId:number;
    role: ROLE;
    createdAt: Date;
    updatedAt: Date;

    constructor(){
        this.uuid = generateUuid();
    }
}