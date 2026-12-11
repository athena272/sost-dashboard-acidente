import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, SortOrder, Types } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { EditorRequestStatus, ROLE_LABELS, UserRole } from '@sost/shared';
import { normalizeEmail } from '../auth/password-reset.util';
import {
  EditorRequest,
  EditorRequestDocument,
} from '../editor-requests/editor-request.schema';
import { User, UserDocument } from './user.schema';

export type CreateUserInput = {
  username: string;
  password: string;
  role: UserRole;
  email?: string;
  name?: string;
};

export type UpdateProfileInput = {
  name?: string;
  email?: string;
};

export type PasswordResetFields = {
  passwordResetCodeHash: string;
  passwordResetExpiresAt: Date;
  passwordResetAttempts: number;
  passwordResetSentAt: Date;
};

export type QueryUsersInput = {
  page?: number;
  limit?: number;
  q?: string;
  role?: UserRole;
  createdFrom?: string;
  createdTo?: string;
  sortBy?: 'username' | 'createdAt' | 'role';
  sortDir?: 'asc' | 'desc';
};

type PublicUserSource = {
  id?: string;
  _id?: { toString(): string };
  username: string;
  role: UserRole;
  email?: string;
  name?: string;
  createdAt?: Date;
};

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(EditorRequest.name)
    private readonly editorRequestModel: Model<EditorRequestDocument>,
  ) {}

  findByUsername(username: string) {
    return this.userModel.findOne({ username: username.toLowerCase() }).exec();
  }

  findByEmail(email: string) {
    return this.userModel.findOne({ email: normalizeEmail(email) }).exec();
  }

  findById(id: string) {
    return this.userModel.findById(id).exec();
  }

  async create(input: CreateUserInput) {
    const passwordHash = await bcrypt.hash(input.password, 10);
    const email = input.email ? normalizeEmail(input.email) : undefined;
    return this.userModel.create({
      username: input.username.toLowerCase(),
      passwordHash,
      email,
      role: input.role,
      name: input.name?.trim() || undefined,
    });
  }

  async count() {
    return this.userModel.countDocuments().exec();
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }

    if (input.name !== undefined) {
      user.name = input.name.trim() || undefined;
    }

    if (input.email !== undefined) {
      await this.applyEmail(user, input.email);
    }

    await user.save();
    return user;
  }

  /**
   * Admin (or self via updateProfile) sets a unique email on a user.
   * Returns the saved user; does not log activity — callers decide.
   */
  async updateEmail(userId: string, email: string) {
    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    await this.applyEmail(user, email);
    await user.save();
    return user;
  }

  private async applyEmail(
    user: UserDocument,
    rawEmail: string,
  ): Promise<void> {
    const email = normalizeEmail(rawEmail);
    const taken = await this.userModel
      .findOne({ email, _id: { $ne: user._id } })
      .exec();
    if (taken) {
      throw new ConflictException('E-mail já está em uso');
    }
    user.email = email;
  }

  async setPasswordReset(userId: string, fields: PasswordResetFields) {
    const user = await this.userModel
      .findByIdAndUpdate(userId, { $set: fields }, { new: true })
      .exec();
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return user;
  }

  async clearPasswordReset(userId: string) {
    await this.userModel
      .findByIdAndUpdate(userId, {
        $unset: {
          passwordResetCodeHash: 1,
          passwordResetExpiresAt: 1,
          passwordResetAttempts: 1,
          passwordResetSentAt: 1,
        },
      })
      .exec();
  }

  async incrementPasswordResetAttempts(userId: string) {
    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $inc: { passwordResetAttempts: 1 } },
        { new: true },
      )
      .exec();
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return user;
  }

  async updatePassword(userId: string, newPassword: string) {
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        {
          $set: { passwordHash },
          $unset: {
            passwordResetCodeHash: 1,
            passwordResetExpiresAt: 1,
            passwordResetAttempts: 1,
            passwordResetSentAt: 1,
          },
        },
        { new: true },
      )
      .exec();
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return user;
  }

  async updateRole(userId: string, role: UserRole) {
    if (role === UserRole.Admin) {
      throw new BadRequestException(
        `Não é permitido atribuir o perfil ${ROLE_LABELS[UserRole.Admin]}`,
      );
    }

    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    if (user.role === UserRole.Admin) {
      throw new BadRequestException(
        `Não é permitido alterar o perfil do ${ROLE_LABELS[UserRole.Admin]}`,
      );
    }

    user.role = role;
    await user.save();
    return user;
  }

  /**
   * Admin hard-deletes a Viewer/Editor. Cancels pending editor requests first.
   * Rejects self-delete and Admin targets.
   */
  async remove(userId: string, actorUserId: string) {
    if (userId === actorUserId) {
      throw new BadRequestException('Não é permitido excluir a própria conta');
    }

    const user = await this.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    if (user.role === UserRole.Admin) {
      throw new BadRequestException(
        `Não é permitido excluir o usuário ${ROLE_LABELS[UserRole.Admin]}`,
      );
    }

    await this.editorRequestModel
      .updateMany(
        {
          userId: new Types.ObjectId(userId),
          status: EditorRequestStatus.Pending,
        },
        {
          $set: {
            status: EditorRequestStatus.Cancelled,
            reviewedAt: new Date(),
          },
        },
      )
      .exec();

    const deleted = await this.userModel.findByIdAndDelete(userId).exec();
    if (!deleted) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return deleted;
  }

  async findAll(query: QueryUsersInput) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: FilterQuery<UserDocument> = {};

    if (query.role) {
      filter.role = query.role;
    }
    if (query.q?.trim()) {
      const regex = new RegExp(query.q.trim(), 'i');
      filter.$or = [{ username: regex }, { name: regex }, { email: regex }];
    }
    if (query.createdFrom || query.createdTo) {
      filter.createdAt = {};
      if (query.createdFrom) {
        filter.createdAt.$gte = new Date(`${query.createdFrom}T00:00:00.000Z`);
      }
      if (query.createdTo) {
        filter.createdAt.$lte = new Date(`${query.createdTo}T23:59:59.999Z`);
      }
    }

    const sortBy = query.sortBy ?? 'createdAt';
    const sortDir: SortOrder = query.sortDir === 'asc' ? 1 : -1;
    const sort: Record<string, SortOrder> = { [sortBy]: sortDir };

    const [items, total] = await Promise.all([
      this.userModel
        .find(filter)
        .select('-passwordHash -passwordResetCodeHash')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      this.userModel.countDocuments(filter).exec(),
    ]);

    return {
      items: items.map((item) => this.toPublic(item)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async migrateMissingRoles(adminUsername: string) {
    const users = await this.userModel
      .find({ $or: [{ role: { $exists: false } }, { role: null }] })
      .exec();
    for (const user of users) {
      user.role =
        user.username === adminUsername.toLowerCase()
          ? UserRole.Admin
          : UserRole.Viewer;
      await user.save();
    }

    const adminCount = await this.userModel.countDocuments({ role: UserRole.Admin });
    if (adminCount === 0) {
      const bootstrap = await this.findByUsername(adminUsername);
      if (bootstrap) {
        bootstrap.role = UserRole.Admin;
        await bootstrap.save();
      }
    }
  }

  toPublic(user: PublicUserSource) {
    const id = user.id ? String(user.id) : user._id ? String(user._id) : '';
    return {
      id,
      username: user.username,
      role: user.role,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
    };
  }
}
