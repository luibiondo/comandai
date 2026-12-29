import { v7 } from "uuid";

/** UUID v7. Gere uma vez por intenção do usuário e reuse em todo reenvio. */
export const newId = (): string => v7();
