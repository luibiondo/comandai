import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Libera a rota (ou o controller inteiro) do login obrigatório. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
