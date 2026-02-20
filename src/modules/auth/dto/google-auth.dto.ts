import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GoogleLoginDto {
  @ApiProperty({ description: 'Google OAuth token from frontend' })
  @IsString()
  @IsNotEmpty()
  token: string;
}

export class GoogleCallbackDto {
  @ApiProperty()
  code: string;
}

export class GoogleUserDto {
  email: string;
  firstName: string;
  lastName: string;
  googleId: string;
  picture?: string;
}
