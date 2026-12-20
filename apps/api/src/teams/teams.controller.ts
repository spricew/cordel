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
import type { EffectivePermissions, Team, TeamMemberWithUser, UserSummary } from '@cordel/types';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { RequirePermission } from '../roles/require-permission.decorator.js';
import { CreateTeamDto } from './dto/create-team.dto.js';
import { UpdateTeamDto } from './dto/update-team.dto.js';
import { AddTeamMemberDto, UpdateTeamMemberRoleDto } from './dto/team-member.dto.js';
import { TeamsService } from './teams.service.js';

// POST /api/v1/organizations/:slug/teams — el equipo vive dentro de una org.
// La organización sale de la ruta, el actor sale del token, nunca del body.
@Controller('organizations')
export class TeamsController {
  public constructor(private readonly teams: TeamsService) {}

  // team:create (org-level, sin teamSlug): el PermissionGuard resuelve
  // slugs → ids y exige el permiso; el service queda sin rol checks.
  @RequirePermission('team:create', 'slug')
  @Post(':slug/teams')
  @HttpCode(HttpStatus.CREATED)
  public create(
    @Param('slug') slug: string,
    @Body() dto: CreateTeamDto,
    @CurrentUser() user: UserSummary,
  ): Promise<Team> {
    return this.teams.create(slug, dto, user.id);
  }

  @Get(':slug/teams')
  public list(@Param('slug') slug: string, @CurrentUser() user: UserSummary): Promise<Team[]> {
    return this.teams.list(slug, user.id);
  }

  @Get(':slug/teams/:teamSlug')
  public findBySlug(
    @Param('slug') slug: string,
    @Param('teamSlug') teamSlug: string,
    @CurrentUser() user: UserSummary,
  ): Promise<Team> {
    return this.teams.findBySlug(slug, teamSlug, user.id);
  }

  @RequirePermission('team:update', 'slug', 'teamSlug')
  @Patch(':slug/teams/:teamSlug')
  public update(
    @Param('slug') slug: string,
    @Param('teamSlug') teamSlug: string,
    @Body() dto: UpdateTeamDto,
    @CurrentUser() user: UserSummary,
  ): Promise<Team> {
    return this.teams.update(slug, teamSlug, dto, user.id);
  }

  @RequirePermission('team:delete', 'slug', 'teamSlug')
  @Delete(':slug/teams/:teamSlug')
  @HttpCode(HttpStatus.NO_CONTENT)
  public async remove(
    @Param('slug') slug: string,
    @Param('teamSlug') teamSlug: string,
    @CurrentUser() user: UserSummary,
  ): Promise<void> {
    await this.teams.remove(slug, teamSlug, user.id);
  }

  // GET /api/v1/organizations/:slug/teams/:teamSlug/members
  @Get(':slug/teams/:teamSlug/members')
  public findMembers(
    @Param('slug') slug: string,
    @Param('teamSlug') teamSlug: string,
    @CurrentUser() user: UserSummary,
  ): Promise<TeamMemberWithUser[]> {
    return this.teams.findMembers(slug, teamSlug, user.id);
  }

  @RequirePermission('team:manage_members', 'slug', 'teamSlug')
  @Post(':slug/teams/:teamSlug/members')
  @HttpCode(HttpStatus.CREATED)
  public addMember(
    @Param('slug') slug: string,
    @Param('teamSlug') teamSlug: string,
    @Body() dto: AddTeamMemberDto,
    @CurrentUser() user: UserSummary,
  ): Promise<TeamMemberWithUser> {
    return this.teams.addMember(slug, teamSlug, dto, user.id);
  }

  @RequirePermission('team:manage_members', 'slug', 'teamSlug')
  @Patch(':slug/teams/:teamSlug/members/:userId')
  public updateMemberRole(
    @Param('slug') slug: string,
    @Param('teamSlug') teamSlug: string,
    @Param('userId') userId: string,
    @Body() dto: UpdateTeamMemberRoleDto,
    @CurrentUser() user: UserSummary,
  ): Promise<TeamMemberWithUser> {
    return this.teams.updateMemberRole(slug, teamSlug, userId, dto, user.id);
  }

  @RequirePermission('team:manage_members', 'slug', 'teamSlug')
  @Delete(':slug/teams/:teamSlug/members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  public async removeMember(
    @Param('slug') slug: string,
    @Param('teamSlug') teamSlug: string,
    @Param('userId') userId: string,
    @CurrentUser() user: UserSummary,
  ): Promise<void> {
    await this.teams.removeMember(slug, teamSlug, userId, user.id);
  }

  // GET /api/v1/organizations/:slug/teams/:teamSlug/effective-role
  @Get(':slug/teams/:teamSlug/effective-role')
  public myEffectivePermissions(
    @Param('slug') slug: string,
    @Param('teamSlug') teamSlug: string,
    @CurrentUser() user: UserSummary,
  ): Promise<EffectivePermissions> {
    return this.teams.myEffectivePermissions(slug, teamSlug, user.id);
  }
}
