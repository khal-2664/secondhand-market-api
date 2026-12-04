import {
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';
import { Post } from '../entities/post.entity';
import { User } from '../entities/user.entity';
import { UserRole } from '../enums/user-role.enum';
import { AdminService } from './admin.service';

@ApiTags('admin')
@ApiBearerAuth()
@ApiResponse({
  status: 401,
  description: 'Chưa đăng nhập hoặc token không hợp lệ',
})
@ApiResponse({
  status: 403,
  description: 'Không phải quản trị viên (FORBIDDEN_ROLE)',
})
@Roles(UserRole.Admin)
@UseInterceptors(ClassSerializerInterceptor, TransformInterceptor)
@Controller({ path: 'admin', version: '1' })
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('posts/:id')
  @ApiOperation({ summary: 'Xem tin đăng, kể cả tin đã bị gỡ' })
  @ApiResponse({ status: 200, description: 'Chi tiết tin, có deletedAt' })
  @ApiResponse({ status: 404, description: 'Không có tin (POST_NOT_FOUND)' })
  findPost(@Param('id', ParseUUIDPipe) id: string): Promise<Post> {
    return this.adminService.findPostIncludingRemoved(id);
  }

  @Delete('posts/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Gỡ tin vi phạm bằng xóa mềm' })
  @ApiResponse({ status: 204, description: 'Đã gỡ tin' })
  @ApiResponse({ status: 404, description: 'Không có tin (POST_NOT_FOUND)' })
  removePost(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.adminService.removePost(id);
  }

  @Patch('users/:id/lock')
  @ApiOperation({
    summary: 'Khóa tài khoản và thu hồi toàn bộ refresh token của tài khoản đó',
  })
  @ApiResponse({ status: 200, description: 'Tài khoản đã bị khóa' })
  @ApiResponse({
    status: 404,
    description: 'Không có người dùng (USER_NOT_FOUND)',
  })
  lockUser(@Param('id', ParseUUIDPipe) id: string): Promise<User> {
    return this.adminService.lockUser(id);
  }
}
