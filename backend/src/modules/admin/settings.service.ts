import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SystemSetting } from './system-setting.entity';
import { AdminAuditLog, AuditAction } from './admin-audit-log.entity';
import { Payment } from '../payment/payment.entity';
import { UserRole } from '../user/user.entity';

type SettingType = 'string' | 'number' | 'boolean' | 'json';

interface SettingDefinition {
  key: string;
  category: string;
  type: SettingType;
  defaultValue: any;
  description?: string;
  isCritical?: boolean;
}

@Injectable()
export class SettingsService {
  private readonly definitions: Map<string, SettingDefinition>;

  constructor(
    @InjectRepository(SystemSetting)
    private readonly settings: Repository<SystemSetting>,
    @InjectRepository(AdminAuditLog)
    private readonly audits: Repository<AdminAuditLog>,
    @InjectRepository(Payment)
    private readonly payments: Repository<Payment>,
  ) {
    const defs: SettingDefinition[] = [
      // PLATFORM
      {
        key: 'platform.name',
        category: 'platform',
        type: 'string',
        defaultValue: 'Ulearn Academy',
      },
      {
        key: 'platform.logoUrl',
        category: 'platform',
        type: 'string',
        defaultValue: '',
      },
      {
        key: 'platform.brandPrimaryColor',
        category: 'platform',
        type: 'string',
        defaultValue: '#0f172a', // slate-900
      },
      {
        key: 'platform.language',
        category: 'platform',
        type: 'string',
        defaultValue: 'en',
      },
      {
        key: 'platform.timezone',
        category: 'platform',
        type: 'string',
        defaultValue: 'Asia/Yangon',
      },
      {
        key: 'platform.maintenanceMode',
        category: 'platform',
        type: 'boolean',
        defaultValue: false,
        isCritical: true,
      },
      {
        key: 'platform.environment',
        category: 'platform',
        type: 'string',
        defaultValue: 'prod', // prod | staging
        isCritical: true,
      },
      {
        key: 'platform.googleOAuthEnabled',
        category: 'platform',
        type: 'boolean',
        defaultValue: true,
        isCritical: true,
      },
      // PAYMENT
      {
        key: 'payment.currency.default',
        category: 'payment',
        type: 'string',
        defaultValue: 'MMK', // MMK | THB | USDT
        isCritical: true,
      },
      {
        key: 'payment.currency.decimalPrecision',
        category: 'payment',
        type: 'number',
        defaultValue: 2,
        isCritical: true,
      },
      // COMMISSION & REVENUE
      {
        key: 'commission.platform.defaultPercent',
        category: 'commission',
        type: 'number',
        defaultValue: 30,
        isCritical: true,
      },
      {
        key: 'commission.platform.allowOverride',
        category: 'commission',
        type: 'boolean',
        defaultValue: true,
        isCritical: true,
      },
      {
        key: 'commission.earnings.holdDays',
        category: 'commission',
        type: 'number',
        defaultValue: 7,
        isCritical: true,
      },
      {
        key: 'commission.payout.minAmount',
        category: 'commission',
        type: 'number',
        defaultValue: 50,
        isCritical: true,
      },
      // AI ASSISTANT
      {
        key: 'ai.geminiApiKey',
        category: 'ai',
        type: 'string',
        defaultValue: '',
        description: 'Gemini API key for AI course generation',
      },
      {
        key: 'ai.courseCreationLimitPerInstructor',
        category: 'ai',
        type: 'number',
        defaultValue: 3,
        description: 'Max number of AI-generated courses per instructor per day',
      },
      // SECURITY (examples)
      {
        key: 'security.password.minLength',
        category: 'security',
        type: 'number',
        defaultValue: 8,
        isCritical: true,
      },
      {
        key: 'security.login.maxAttempts',
        category: 'security',
        type: 'number',
        defaultValue: 5,
        isCritical: true,
      },
    ];

    this.definitions = new Map(defs.map((d) => [d.key, d]));
  }

  private getDefinition(key: string): SettingDefinition {
    const def = this.definitions.get(key);
    if (!def) {
      throw new BadRequestException(`Unknown setting key: ${key}`);
    }
    return def;
  }

  private castFromString(def: SettingDefinition, raw: string): any {
    switch (def.type) {
      case 'string':
        return raw;
      case 'number': {
        const n = Number(raw);
        if (!Number.isFinite(n)) {
          throw new BadRequestException(`Invalid number for ${def.key}`);
        }
        return n;
      }
      case 'boolean':
        return raw === 'true';
      case 'json':
        try {
          return JSON.parse(raw);
        } catch {
          throw new BadRequestException(`Invalid JSON for ${def.key}`);
        }
      default:
        return raw;
    }
  }

  private stringifyForStore(def: SettingDefinition, value: any): string {
    if (value === undefined || value === null) {
      throw new BadRequestException(`Value for ${def.key} cannot be null`);
    }
    switch (def.type) {
      case 'string':
        return String(value);
      case 'number': {
        const n = Number(value);
        if (!Number.isFinite(n)) {
          throw new BadRequestException(`Invalid number for ${def.key}`);
        }
        return String(n);
      }
      case 'boolean':
        return value ? 'true' : 'false';
      case 'json':
        return JSON.stringify(value);
      default:
        return String(value);
    }
  }

  async get(key: string): Promise<any> {
    const def = this.getDefinition(key);
    const existing = await this.settings.findOne({ where: { key } });
    if (!existing) return def.defaultValue;
    return this.castFromString(def, existing.value);
  }

  async getCategory(category: string): Promise<Record<string, any>> {
    const result: Record<string, any> = {};
    for (const def of this.definitions.values()) {
      if (def.category !== category) continue;
      result[def.key] = await this.get(def.key);
    }
    return result;
  }

  async getAll(): Promise<Record<string, Record<string, any>>> {
    const grouped: Record<string, Record<string, any>> = {};
    for (const def of this.definitions.values()) {
      if (!grouped[def.category]) grouped[def.category] = {};
      grouped[def.category][def.key] = await this.get(def.key);
    }
    return grouped;
  }

  async update(
    key: string,
    value: any,
    adminId: string,
    adminRole: UserRole,
  ): Promise<{ oldValue: any; newValue: any }> {
    const def = this.getDefinition(key);

    if (
      def.isCritical &&
      adminRole !== UserRole.ADMIN &&
      adminRole !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException(
        'Only Admin or Super Admin can update this setting',
      );
    }

    const newValueString = this.stringifyForStore(def, value);

    let existing = await this.settings.findOne({ where: { key } });
    const oldValueParsed = existing
      ? this.castFromString(def, existing.value)
      : def.defaultValue;

    if (!existing) {
      existing = this.settings.create({
        key: def.key,
        category: def.category,
        valueType: def.type,
        value: newValueString,
        isCritical: !!def.isCritical,
        updatedBy: adminId,
      });
    } else {
      existing.value = newValueString;
      existing.updatedBy = adminId;
    }

    await this.settings.save(existing);

    const newValueParsed = this.castFromString(def, newValueString);

    // If default currency changed, update all payment records
    if (key === 'payment.currency.default' && oldValueParsed !== newValueParsed) {
      await this.payments
        .createQueryBuilder()
        .update()
        .set({ currency: newValueParsed as string })
        .execute();
    }

    await this.audits.save(
      this.audits.create({
        adminId,
        action: AuditAction.SETTINGS_UPDATED,
        description: `Setting ${key} updated`,
        metadata: {
          key,
          category: def.category,
          oldValue: oldValueParsed,
          newValue: newValueParsed,
          valueType: def.type,
        },
      }),
    );

    return {
      oldValue: oldValueParsed,
      newValue: newValueParsed,
    };
  }

  async bulkUpdate(
    changes: Array<{ key: string; value: any }>,
    adminId: string,
    adminRole: UserRole,
  ) {
    const results: Array<{ key: string; oldValue: any; newValue: any }> = [];
    for (const change of changes) {
      const r = await this.update(change.key, change.value, adminId, adminRole);
      results.push({ key: change.key, ...r });
    }
    return results;
  }
}

