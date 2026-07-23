import { Injectable, UnauthorizedException } from '@nestjs/common';

export interface UserSession {
  userId: string;
  username: string;
  role: 'MINER' | 'BUYING_CENTRE_OFFICER' | 'REGULATOR' | 'ADMIN';
  token: string;
}

@Injectable()
export class AuthService {
  async login(username: string, role: string): Promise<UserSession> {
    const validRoles = ['MINER', 'BUYING_CENTRE_OFFICER', 'REGULATOR', 'ADMIN'];
    const uppercaseRole = role ? role.toUpperCase() : 'REGULATOR';

    if (!validRoles.includes(uppercaseRole)) {
      throw new UnauthorizedException(`Invalid user role '${role}'`);
    }

    return {
      userId: `usr_${Date.now()}`,
      username: username || 'officer@mineid.ng',
      role: uppercaseRole as any,
      token: `jwt_mock_token_${Date.now()}`,
    };
  }
}
