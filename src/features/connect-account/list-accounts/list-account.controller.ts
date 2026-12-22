import { Controller, Get, Query } from "@nestjs/common";
import { ListAccountHandler } from "./list-account.handler";
import { ListAccountQuery } from "./list-account.query";

@Controller("connect-accounts")
export class ListAccountController {
    constructor(private readonly handler: ListAccountHandler){}

    @Get()
    public async handle(@Query() queryParams: ListAccountQuery) {
        const query = new ListAccountQuery(queryParams);
        return await this.handler.handle(query);
    }
}