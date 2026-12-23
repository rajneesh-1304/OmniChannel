import { STATUS } from './enum/status';
import { v4 as generateUuid } from 'uuid';

export class Users {
  id: number;
  uuid: string;
  email: string;
  firstName: string;
  lastName: string;
  passwordHash?: string | null;
  status: STATUS;
  bio: string;
  createdAt: Date;
  updatedAt: Date;

  constructor() {
    this.uuid = generateUuid();
  }
}
