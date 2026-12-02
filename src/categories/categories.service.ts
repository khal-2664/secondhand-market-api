import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../entities/category.entity';
import { categoryNotFoundError } from './categories.errors';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
  ) {}

  findAll(): Promise<Category[]> {
    return this.categories.find({ order: { name: 'ASC' } });
  }

  async assertExists(id: string): Promise<void> {
    if (!(await this.categories.existsBy({ id }))) {
      throw categoryNotFoundError();
    }
  }
}
