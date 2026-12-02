export const POST_POLICY = 'postPolicy';

export const POST_SORT_BY = ['createdAt', 'price'] as const;
export type PostSortBy = (typeof POST_SORT_BY)[number];

export const POST_SORT_ORDER = ['ASC', 'DESC'] as const;
export type PostSortOrder = (typeof POST_SORT_ORDER)[number];

export const POST_SORT_COLUMNS = {
  createdAt: 'post.createdAt',
  price: 'post.price',
} as const satisfies Record<PostSortBy, string>;

export const POST_KEYWORD_MAX_LENGTH = 100;
export const POST_FILTER_PRICE_MIN = 0;
