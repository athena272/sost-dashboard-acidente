import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { EditorRequestStatus, UserRole } from '@sost/shared';
import { UsersService } from './users.service';

describe('UsersService.updateRole', () => {
  const save = jest.fn();
  const findById = jest.fn();
  const service = Object.create(UsersService.prototype) as UsersService;

  beforeEach(() => {
    save.mockReset();
    findById.mockReset();
    (service as unknown as { findById: typeof findById }).findById = findById;
  });

  it('rejects promoting to admin', async () => {
    await expect(service.updateRole('1', UserRole.Admin)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects changing the admin user', async () => {
    findById.mockResolvedValue({
      role: UserRole.Admin,
      save,
    });
    await expect(service.updateRole('1', UserRole.Editor)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('updates viewer to editor', async () => {
    const user = { role: UserRole.Viewer, save };
    findById.mockResolvedValue(user);
    const result = await service.updateRole('1', UserRole.Editor);
    expect(result.role).toBe(UserRole.Editor);
    expect(save).toHaveBeenCalled();
  });
});

describe('UsersService.updateProfile email', () => {
  const save = jest.fn();
  const findById = jest.fn();
  const findOneExec = jest.fn();
  const service = Object.create(UsersService.prototype) as UsersService;

  beforeEach(() => {
    save.mockReset().mockResolvedValue(undefined);
    findById.mockReset();
    findOneExec.mockReset();
    (service as unknown as { findById: typeof findById }).findById = findById;
    (service as unknown as { userModel: { findOne: jest.Mock } }).userModel = {
      findOne: jest.fn(() => ({ exec: findOneExec })),
    };
  });

  it('rejects email already used by another user', async () => {
    findById.mockResolvedValue({
      _id: '1',
      name: 'A',
      save,
    });
    findOneExec.mockResolvedValue({ _id: '2', email: 'taken@example.com' });

    await expect(
      service.updateProfile('1', { email: 'taken@example.com' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('saves normalized email when available', async () => {
    const user = { _id: '1', name: 'A', email: undefined as string | undefined, save };
    findById.mockResolvedValue(user);
    findOneExec.mockResolvedValue(null);

    const result = await service.updateProfile('1', {
      email: '  Me@Example.com ',
    });

    expect(result.email).toBe('me@example.com');
    expect(save).toHaveBeenCalled();
  });
});

describe('UsersService.updateEmail', () => {
  const save = jest.fn();
  const findById = jest.fn();
  const findOneExec = jest.fn();
  const service = Object.create(UsersService.prototype) as UsersService;

  beforeEach(() => {
    save.mockReset().mockResolvedValue(undefined);
    findById.mockReset();
    findOneExec.mockReset();
    (service as unknown as { findById: typeof findById }).findById = findById;
    (service as unknown as { userModel: { findOne: jest.Mock } }).userModel = {
      findOne: jest.fn(() => ({ exec: findOneExec })),
    };
  });

  it('rejects when user is missing', async () => {
    findById.mockResolvedValue(null);
    await expect(
      service.updateEmail('missing', 'a@example.com'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects email already used by another user', async () => {
    findById.mockResolvedValue({ _id: '1', email: undefined, save });
    findOneExec.mockResolvedValue({ _id: '2', email: 'taken@example.com' });

    await expect(
      service.updateEmail('1', 'taken@example.com'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('saves normalized email', async () => {
    const user = {
      _id: '1',
      email: undefined as string | undefined,
      save,
    };
    findById.mockResolvedValue(user);
    findOneExec.mockResolvedValue(null);

    const result = await service.updateEmail('1', '  Admin@Example.com ');
    expect(result.email).toBe('admin@example.com');
    expect(save).toHaveBeenCalled();
  });
});

describe('UsersService.toPublic', () => {
  const service = Object.create(UsersService.prototype) as UsersService;

  it('includes email when present', () => {
    expect(
      service.toPublic({
        id: '1',
        username: 'viewer',
        role: UserRole.Viewer,
        email: 'viewer@example.com',
      }),
    ).toEqual(
      expect.objectContaining({
        id: '1',
        email: 'viewer@example.com',
      }),
    );
  });
});

describe('UsersService.remove', () => {
  const VIEWER_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  const EDITOR_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';
  const ADMIN_ID = 'cccccccccccccccccccccccc';
  const ACTOR_ID = 'dddddddddddddddddddddddd';
  const GONE_ID = 'eeeeeeeeeeeeeeeeeeeeeeee';
  const MISSING_ID = 'ffffffffffffffffffffffff';

  const findById = jest.fn();
  const updateManyExec = jest.fn();
  const findByIdAndDeleteExec = jest.fn();
  const service = Object.create(UsersService.prototype) as UsersService;

  beforeEach(() => {
    findById.mockReset();
    updateManyExec.mockReset().mockResolvedValue({ modifiedCount: 0 });
    findByIdAndDeleteExec.mockReset();
    (service as unknown as { findById: typeof findById }).findById = findById;
    (
      service as unknown as {
        editorRequestModel: { updateMany: jest.Mock };
        userModel: { findByIdAndDelete: jest.Mock };
      }
    ).editorRequestModel = {
      updateMany: jest.fn(() => ({ exec: updateManyExec })),
    };
    (
      service as unknown as {
        userModel: { findByIdAndDelete: jest.Mock };
      }
    ).userModel = {
      findByIdAndDelete: jest.fn(() => ({ exec: findByIdAndDeleteExec })),
    };
  });

  it('rejects self-delete', async () => {
    await expect(service.remove(ACTOR_ID, ACTOR_ID)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(findById).not.toHaveBeenCalled();
  });

  it('rejects when user is missing', async () => {
    findById.mockResolvedValue(null);
    await expect(service.remove(MISSING_ID, ACTOR_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects deleting an admin user', async () => {
    findById.mockResolvedValue({
      role: UserRole.Admin,
      username: 'admin',
    });
    await expect(service.remove(ADMIN_ID, ACTOR_ID)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(updateManyExec).not.toHaveBeenCalled();
    expect(findByIdAndDeleteExec).not.toHaveBeenCalled();
  });

  it('cancels pending editor requests and deletes a viewer', async () => {
    const target = {
      _id: VIEWER_ID,
      username: 'viewer1',
      role: UserRole.Viewer,
      name: 'Viewer One',
    };
    findById.mockResolvedValue(target);
    findByIdAndDeleteExec.mockResolvedValue(target);

    const result = await service.remove(VIEWER_ID, ACTOR_ID);

    expect(result).toBe(target);
    expect(updateManyExec).toHaveBeenCalled();
    expect(findByIdAndDeleteExec).toHaveBeenCalled();
    const updateMany = (
      service as unknown as { editorRequestModel: { updateMany: jest.Mock } }
    ).editorRequestModel.updateMany;
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        status: EditorRequestStatus.Pending,
      }),
      expect.objectContaining({
        $set: expect.objectContaining({
          status: EditorRequestStatus.Cancelled,
        }),
      }),
    );
  });

  it('deletes an editor user', async () => {
    const target = {
      _id: EDITOR_ID,
      username: 'editor1',
      role: UserRole.Editor,
    };
    findById.mockResolvedValue(target);
    findByIdAndDeleteExec.mockResolvedValue(target);

    const result = await service.remove(EDITOR_ID, ACTOR_ID);
    expect(result.role).toBe(UserRole.Editor);
    expect(findByIdAndDeleteExec).toHaveBeenCalled();
  });

  it('throws NotFound when delete returns null after checks', async () => {
    findById.mockResolvedValue({
      role: UserRole.Viewer,
      username: 'gone',
    });
    findByIdAndDeleteExec.mockResolvedValue(null);

    await expect(service.remove(GONE_ID, ACTOR_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
