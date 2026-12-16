import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import type {
  UserSummary,
  MembershipWithUser,
  Organization,
  OrganizationOverview,
} from '@cordel/types';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { RequirePermission } from '../roles/require-permission.decorator.js';
import { CreateOrganizationDto } from './dto/create-organization.dto.js';
import { UpdateOrganizationDto } from './dto/update-organization.dto.js';
import {
  TransferOwnershipDto,
  UpdateOrganizationMemberRoleDto,
} from './dto/organization-member.dto.js';
import { OrganizationsService, type CreatedOrganization } from './organizations.service.js';

@Controller('organizations')
export class OrganizationsController {
  public constructor(private readonly org: OrganizationsService) {}

  @Get()
  public listMine(@CurrentUser() user: UserSummary): Promise<OrganizationOverview[]> {
    return this.org.listMine(user.id);
  }

  @Get(':slug')
  public findBySlug(
    @Param('slug') slug: string,
    @CurrentUser() user: UserSummary,
  ): Promise<Organization> {
    return this.org.findBySlug(slug, user.id);
  }

  @Get(':slug/members')
  public findMembersBySlug(
    @Param('slug') slug: string,
    @CurrentUser() user: UserSummary,
  ): Promise<MembershipWithUser[]> {
    return this.org.findMembersBySlug(slug, user.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  public create(
    @Body() dto: CreateOrganizationDto,
    @CurrentUser() user: UserSummary,
  ): Promise<CreatedOrganization> {
    return this.org.create(dto, user.id);
  }

  // organization:update lo tienen OWNER y ADMIN; el service cuida la
  // unicidad del slug y devuelve el mismo 404 para orgs ajenas.
  @RequirePermission('organization:update', 'slug')
  @Patch(':slug')
  public update(
    @Param('slug') slug: string,
    @Body() dto: UpdateOrganizationDto,
    @CurrentUser() user: UserSummary,
  ): Promise<Organization> {
    return this.org.update(slug, dto, user.id);
  }

  // organization:delete es exclusivo del OWNER (matriz ADR 002).
  @RequirePermission('organization:delete', 'slug')
  @Delete(':slug')
  @HttpCode(HttpStatus.NO_CONTENT)
  public async remove(
    @Param('slug') slug: string,
    @CurrentUser() user: UserSummary,
  ): Promise<void> {
    await this.org.remove(slug, user.id);
  }

  @RequirePermission('member:update_role', 'slug')
  @Patch(':slug/members/:userId')
  public updateMemberRole(
    @Param('slug') slug: string,
    @Param('userId') userId: string,
    @Body() dto: UpdateOrganizationMemberRoleDto,
    @CurrentUser() user: UserSummary,
  ): Promise<MembershipWithUser> {
    return this.org.updateMemberRole(slug, userId, dto, user.id);
  }

  @RequirePermission('member:remove', 'slug')
  @Delete(':slug/members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  public async removeMember(
    @Param('slug') slug: string,
    @Param('userId') userId: string,
    @CurrentUser() user: UserSummary,
  ): Promise<void> {
    await this.org.removeMember(slug, userId, user.id);
  }

  // La transferencia no se delega a la matriz: solo el OWNER actual
  // puede cederla, y el service lo vuelve a comprobar.
  @Post(':slug/transfer-ownership')
  public transferOwnership(
    @Param('slug') slug: string,
    @Body() dto: TransferOwnershipDto,
    @CurrentUser() user: UserSummary,
  ): Promise<Organization> {
    return this.org.transferOwnership(slug, dto.userId, user.id);
  }
}
