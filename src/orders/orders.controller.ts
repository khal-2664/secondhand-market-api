import {
  applyDecorators,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';
import { Order } from '../entities/order.entity';
import { OrderStatusHistory } from '../entities/order-status-history.entity';
import { OrderAction } from '../enums/order-action.enum';
import { CreateOrderDto } from './dto/create-order.dto';
import { OrdersService } from './orders.service';
import { OrderListResult } from './orders.types';

function ApiTransitionResponses(): MethodDecorator {
  return applyDecorators(
    ApiResponse({ status: 200, description: 'Đơn đã chuyển trạng thái' }),
    ApiResponse({ status: 400, description: 'id không phải UUID' }),
    ApiResponse({ status: 401, description: 'Chưa đăng nhập' }),
    ApiResponse({
      status: 404,
      description: 'Không có đơn (ORDER_NOT_FOUND)',
    }),
    ApiResponse({
      status: 403,
      description: 'Không phải bên được phép (NOT_ORDER_PARTY)',
    }),
    ApiResponse({
      status: 409,
      description:
        'Trạng thái hiện tại không cho phép (QT4_INVALID_TRANSITION)',
    }),
  );
}

@ApiTags('orders')
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Đặt mua một tin đăng' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
  })
  @ApiResponse({ status: 201, description: 'Tạo đơn thành công' })
  @ApiResponse({
    status: 400,
    description:
      'Body sai, tự mua tin của mình (QT1_SELF_PURCHASE) hoặc không có tin (POST_NOT_FOUND)',
  })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({
    status: 409,
    description:
      'Tin không còn đang bán (QT2_NOT_AVAILABLE) hoặc đã có đơn đang hoạt động (QT3_ORDER_EXISTS)',
  })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser('id') buyerId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<Order> {
    return this.ordersService.create(dto, buyerId, idempotencyKey);
  }

  @Get()
  @ApiOperation({ summary: 'Danh sách đơn của tài khoản đang đăng nhập' })
  @ApiResponse({ status: 200, description: 'Danh sách đơn theo trang' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  findAll(
    @CurrentUser('id') buyerId: string,
    @Query() query: PaginationQueryDto,
  ): Promise<OrderListResult> {
    return this.ordersService.findAll(buyerId, query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Chi tiết đơn (chỉ người mua hoặc người bán của đơn)',
  })
  @ApiResponse({ status: 200, description: 'Chi tiết đơn' })
  @ApiResponse({ status: 400, description: 'id không phải UUID' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({
    status: 403,
    description: 'Không thuộc đơn này (NOT_ORDER_PARTY)',
  })
  @ApiResponse({ status: 404, description: 'Không có đơn (ORDER_NOT_FOUND)' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ): Promise<Order> {
    return this.ordersService.findOne(id, userId);
  }

  @Get(':id/history')
  @ApiOperation({
    summary: 'Lịch sử chuyển trạng thái của đơn, cũ nhất trước',
  })
  @ApiResponse({ status: 200, description: 'Danh sách lần chuyển trạng thái' })
  @ApiResponse({ status: 400, description: 'id không phải UUID' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({
    status: 403,
    description: 'Không thuộc đơn này (NOT_ORDER_PARTY)',
  })
  @ApiResponse({ status: 404, description: 'Không có đơn (ORDER_NOT_FOUND)' })
  findHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ): Promise<OrderStatusHistory[]> {
    return this.ordersService.findHistory(id, userId);
  }

  @Patch(':id/confirm')
  @ApiOperation({ summary: 'Người bán xác nhận đơn pending' })
  @ApiTransitionResponses()
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ): Promise<Order> {
    return this.ordersService.transition(id, OrderAction.Confirm, userId);
  }

  @Patch(':id/complete')
  @ApiOperation({ summary: 'Người mua xác nhận đã nhận hàng, hoàn tất đơn' })
  @ApiTransitionResponses()
  complete(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ): Promise<Order> {
    return this.ordersService.transition(id, OrderAction.Complete, userId);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Người mua hoặc người bán hủy đơn' })
  @ApiTransitionResponses()
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ): Promise<Order> {
    return this.ordersService.transition(id, OrderAction.Cancel, userId);
  }
}
