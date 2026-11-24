import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo(): { name: string; description: string } {
    return {
      name: 'simon-back',
      description: 'Backend del modulo SIMON.',
    };
  }
}
