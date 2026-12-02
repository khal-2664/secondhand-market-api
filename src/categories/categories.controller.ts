import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';
import { Category } from '../entities/category.entity';
import { CategoriesService } from './categories.service';

@ApiTags('categories')
@UseInterceptors(TransformInterceptor)
@Controller({ path: 'categories', version: '1' })
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Danh sách danh mục, sắp xếp theo tên' })
  @ApiResponse({ status: 200, description: 'Danh sách danh mục' })
  findAll(): Promise<Category[]> {
    return this.categoriesService.findAll();
  }
}
