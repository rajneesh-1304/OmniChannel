import { STATUS } from '../users/enum/status';
import { v4 as generateUuid } from 'uuid';

export class Organization {
  id: number;
  uuid: string;
  name: string;
  slug: string;
  logoUrl: string;
  status: STATUS;
  createdAt: Date;
  updatedAt: Date;

  constructor() {
    this.uuid = generateUuid();
  }
}
