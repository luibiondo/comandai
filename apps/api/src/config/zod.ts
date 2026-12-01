import { z } from 'zod';

// Mensagens de validação em português (aparecem nas respostas 400 da API e nos erros do env).
z.config(z.locales.ptBR());
