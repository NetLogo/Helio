import type { UserRecord } from './database/user.record.ts';
import type { Mapper } from '#src/shared/ddd/mapper.interface.ts';
import type { UserEntity } from '#src/modules/user/domain/user.types.ts';
import type { UserResponseDto } from '#src/modules/user/dtos/user.response.dto.ts';

export default function userMapper(): Mapper<UserEntity, UserRecord, UserResponseDto> {
  return {
    toDomain(record: UserRecord): UserEntity {
      return {
        ...record,
        createdAt: new Date(record.createdAt),
        updatedAt: new Date(record.updatedAt),
        deletedAt: record.deletedAt ? new Date(record.deletedAt) : null,
      };
    },

    toResponse(entity: UserEntity): UserResponseDto {
      return {
        id: entity.id,
        name: entity.name,
        emailVerified: entity.emailVerified,
        image: entity.image,
        systemRole: entity.systemRole,
        createdAt: entity.createdAt.toISOString(),
        updatedAt: entity.updatedAt.toISOString(),
      };
    },

    toPersistence(entity: UserEntity): UserRecord {
      return {
        ...entity,
      };
    },
  };
}
