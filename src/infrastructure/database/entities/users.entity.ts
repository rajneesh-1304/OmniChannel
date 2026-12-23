import { EntitySchema } from '@mikro-orm/core';
import { STATUS } from '../../../domain/users/enum/status';
import { Users } from '../../../domain/users/users';

export const UserEntity = new EntitySchema<Users>({
  class: Users,
  tableName: 'users',

  properties: {
    id: {
      type: 'number',
      primary: true,
      autoincrement: true,
    },
    uuid: {
      type: 'uuid',
      unique: true,
    },
    email: {
      type: 'string',
      unique: true,
      nullable: false,
    },
    firstName: {
      type: 'string',
      nullable: false,
    },
    lastName: {
      type: 'string',
      nullable: true,
    },
    passwordHash: {
      type: 'string',
      nullable: true,
    },
    status: {
      type: 'enum',
      enum: true,
      items: () => STATUS,
      default: STATUS.ACTIVE,
    },
    bio: {
      type: 'text',
      nullable: true,
    },
    createdAt: {
      type: 'timestamp',
      onCreate: () => new Date(),
      nullable: false,
    },
    updatedAt: {
      type: 'timestamp',
      onCreate: () => new Date(),
      onUpdate: () => new Date(),
      nullable: true,
    },
  },
});
