import { signAuthToken } from '../auth/jwt.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { userRepository } from '../repositories/user.repository.js';
import { AppError } from '../utils/appError.js';

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  profileImageUrl?: string;
  createdAt: Date;
}

export interface RegisterResponseDto {
  user: PublicUserDto;
  message: string;
}

export interface AuthResponseDto {
  token: string;
  user: PublicUserDto;
}

export const authService = {
  async register(input: {
    name: string;
    email: string;
    password: string;
  }): Promise<RegisterResponseDto> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'user'
    });

    // Do not auto-issue a session token on registration; user must sign in explicitly.
    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        profileImageUrl: user.profileImageUrl,
        createdAt: user.createdAt
      },
      message: 'Account created successfully. Please sign in to continue.'
    };
  },

  async login(input: { email: string; password: string }): Promise<AuthResponseDto> {
    const user = await userRepository.findByEmail(input.email, true);
    if (!user) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const isMatch = await verifyPassword(input.password, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role
    });

    return {
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        profileImageUrl: user.profileImageUrl,
        createdAt: user.createdAt
      }
    };
  },

  async getCurrentUser(userId: string): Promise<PublicUserDto> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError('Authenticated user not found.', 404, 'USER_NOT_FOUND');
    }

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      profileImageUrl: user.profileImageUrl,
      createdAt: user.createdAt
    };
  }
};
