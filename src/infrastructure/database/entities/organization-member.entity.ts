// import { EntitySchema } from "@mikro-orm/core";
// import { OrganizationMember } from "src/domain/organization/organization-member";

// export const OrganizationMemberEntity = new EntitySchema<OrganizationMember>({
//     // class: OrganizationMember,
//     name:'organization-member',
//     properties:{
//         id:{
//             type:'number',
//             primary:true,
//             autoincrement: true
//         },
//         uuid:{
//             type:'uuid',
//             unique: true
//         },
//         userId:{
//             type: 'number',
//             nullable: true
//         },
//         organizationId: {
//             type: 'number',
//             nullable: true
//         }
//     }
// })


// /connected-accounts/:provider/connection	Initiate account connection
// GET	/connected-accounts/:provider/callback	Complete OAuth authorization
// GET	/connected-accounts	List connected accounts
// DELETE	/connected-accounts/:uuid