import { EntitySchema } from "@mikro-orm/core";
import { Organization } from '../../../domain/organization/organization';
import { STATUS } from '../../../domain/users/enum/status';

export const OrganizationEntity = new EntitySchema<Organization>({
    class: Organization,
    tableName: "organization",

    properties: {
        id: {
            type: "number",
            primary: true,
            autoincrement: true
        },
        uuid: {
            type: "string",
            unique: true
        },
        name: {
            type: "string",
            unique: true
        },
        slug: {
            type: "string",
            unique: true
        },
        logoUrl: {
            type: "string",
            nullable: true
        },
        status: {
            type: "enum",
            enum: true,
            items: () => STATUS,
            default: STATUS.ACTIVE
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