import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import {
  RegisterDto,
  LoginDto,
  SendOtpDto,
  VerifyOtpDto,
  GoogleUserDto,
  RefreshTokenDto,
  ResetPasswordDto,
  ChangePasswordDto,
} from './dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly SALT_ROUNDS = 12;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, this.SALT_ROUNDS);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        hashedPassword,
        firstName: dto.firstName,
        lastName: dto.lastName,
        countryCode: dto.countryCode || '+91',
        mobile: dto.mobile,
        status: 'PENDING_VERIFICATION',
      },
    });

    await this.createAndSendOtp(user.id, user.email, 'verification');

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      message: 'Registration successful. Please verify your email with the OTP sent.',
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.hashedPassword);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status === 'SUSPENDED') {
      throw new UnauthorizedException('Your account has been suspended');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    const tokens = await this.generateTokens(user.id, user.email);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isVerified: user.isVerified,
      },
    };
  }

  async googleLoginWithToken(token: string) {
    // Decode the Google JWT token (without verification for now - in production, verify with Google's public keys)
    const tokenParts = token.split('.');
    if (tokenParts.length !== 3) {
      throw new BadRequestException('Invalid Google token format');
    }

    try {
      const payload = JSON.parse(Buffer.from(tokenParts[1], 'base64').toString('utf-8'));
      
      const googleUser: GoogleUserDto = {
        email: payload.email,
        firstName: payload.given_name || payload.name?.split(' ')[0] || 'User',
        lastName: payload.family_name || payload.name?.split(' ').slice(1).join(' ') || '',
        googleId: payload.sub, // Google's unique user ID
        picture: payload.picture,
      };

      return this.googleLogin(googleUser);
    } catch (error) {
      this.logger.error(`Failed to decode Google token: ${error.message}`);
      throw new BadRequestException('Invalid Google token');
    }
  }

  async googleLogin(googleUser: GoogleUserDto) {
    let user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { googleId: googleUser.googleId },
          { email: googleUser.email.toLowerCase() },
        ],
      },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: googleUser.email.toLowerCase(),
          googleId: googleUser.googleId,
          firstName: googleUser.firstName,
          lastName: googleUser.lastName || '',
          hashedPassword: '',
          status: 'ACTIVE',
          isVerified: true,
          emailVerifiedAt: new Date(),
        },
      });
    } else if (!user.googleId) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: googleUser.googleId,
          isVerified: true,
          status: 'ACTIVE',
          emailVerifiedAt: user.emailVerifiedAt || new Date(),
        },
      });
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    const tokens = await this.generateTokens(user.id, user.email);

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isVerified: user.isVerified,
      },
    };
  }

  async sendOtp(dto: SendOtpDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    await this.createAndSendOtp(user.id, user.email, dto.purpose || 'verification');

    return {
      success: true,
      message: 'OTP sent successfully to your email',
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const otpRecord = await this.prisma.emailOtp.findFirst({
      where: {
        userId: user.id,
        otp: dto.otp,
        purpose: dto.purpose || 'verification',
        isUsed: false,
        expiresAt: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    await this.prisma.emailOtp.update({
      where: { id: otpRecord.id },
      data: { isUsed: true },
    });

    if (dto.purpose === 'verification' || !dto.purpose) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          isVerified: true,
          status: 'ACTIVE',
          emailVerifiedAt: new Date(),
        },
      });

      const tokens = await this.generateTokens(user.id, user.email);

      return {
        success: true,
        message: 'Email verified successfully',
        ...tokens,
      };
    }

    return {
      success: true,
      message: 'OTP verified successfully',
    };
  }

  async refreshToken(dto: RefreshTokenDto) {
    try {
      const payload = this.jwtService.verify(dto.refreshToken);
      
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      return this.generateTokens(user.id, user.email);
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const otpRecord = await this.prisma.emailOtp.findFirst({
      where: {
        userId: user.id,
        otp: dto.otp,
        purpose: 'password_reset',
        isUsed: false,
        expiresAt: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, this.SALT_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.emailOtp.update({
        where: { id: otpRecord.id },
        data: { isUsed: true },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { hashedPassword },
      }),
    ]);

    return {
      success: true,
      message: 'Password reset successfully',
    };
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    const isPasswordValid = await bcrypt.compare(dto.currentPassword, user.hashedPassword);
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, this.SALT_ROUNDS);

    await this.prisma.user.update({
      where: { id: userId },
      data: { hashedPassword },
    });

    return {
      success: true,
      message: 'Password changed successfully',
    };
  }

  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        countryCode: true,
        mobile: true,
        status: true,
        role: true,
        isVerified: true,
        isWhatsappEnabled: true,
        preferences: true,
        profileData: true,
        createdAt: true,
        lastLogin: true,
      },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    return user;
  }

  async updateProfile(userId: number, data: any) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        mobile: data.mobile,
        countryCode: data.countryCode,
        isWhatsappEnabled: data.isWhatsappEnabled,
        preferences: data.preferences,
        profileData: data.profileData,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        countryCode: true,
        mobile: true,
        isWhatsappEnabled: true,
        preferences: true,
        profileData: true,
      },
    });

    return user;
  }

  private async generateTokens(userId: number, email: string) {
    const payload = { sub: userId, email };

    const accessTokenExpireMinutes = this.configService.get<number>('jwt.accessTokenExpireMinutes') || 1440;
    const refreshTokenExpireDays = this.configService.get<number>('jwt.refreshTokenExpireDays') || 30;

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        expiresIn: `${accessTokenExpireMinutes}m`,
      }),
      this.jwtService.signAsync(payload, {
        expiresIn: `${refreshTokenExpireDays}d`,
      }),
    ]);

    return {
      accessToken,
      access_token: accessToken,
      refreshToken,
      refresh_token: refreshToken,
      tokenType: 'Bearer',
      token_type: 'Bearer',
      expiresIn: accessTokenExpireMinutes * 60,
      expires_in: accessTokenExpireMinutes * 60,
    };
  }

  private async createAndSendOtp(userId: number, email: string, purpose: string) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await this.prisma.emailOtp.create({
      data: {
        userId,
        email,
        otp,
        purpose,
        expiresAt,
      },
    });

    this.logger.log(`OTP ${otp} generated for ${email} (purpose: ${purpose})`);
    // Email sending would be implemented here using nodemailer or similar
  }
}
