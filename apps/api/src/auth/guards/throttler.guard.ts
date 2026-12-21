import { HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { DomainError } from '../../common/domain-error.js';

/**
 * `ThrottlerGuard` com o 429 no formato `ErrorResponse` (`code`
 * `TOO_MANY_REQUESTS`, `error` e mensagem em português). O padrão do pacote
 * devolve só `{ statusCode, message }`. Limites e trackers não mudam.
 */
@Injectable()
export class ApiThrottlerGuard extends ThrottlerGuard {
  protected override throwThrottlingException(): Promise<void> {
    throw new DomainError(
      HttpStatus.TOO_MANY_REQUESTS,
      'TOO_MANY_REQUESTS',
      'Muitas tentativas; aguarde um pouco e tente de novo',
    );
  }
}
