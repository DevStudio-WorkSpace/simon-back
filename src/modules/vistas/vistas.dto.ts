import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  AccionBitacoraDb,
  EstadoActividadDb,
  OrigenMarquesinaDb,
  TipoMarquesinaDb,
} from '../../database/database.types';
import { ScreenStatePayload } from '../ordenes/ordenes.dto';

export type ServicePriorityView = 'urgente' | 'programado';
export type ServiceStateView =
  'atendiendo' | 'programado' | 'espera_repuesto' | 'sin_tecnico' | 'terminado';
export type ServiceModalityView = 'visita' | 'remoto' | 'taller';

export interface ServiceItemView {
  id: string;
  orderNumber: string;
  priority: ServicePriorityView;
  priorityLabel: 'Urgente' | 'Programado';
  time: string;
  technicianName: string;
  clientName: string;
  modality: ServiceModalityView;
  serviceDescription: string;
  machineModel: string;
  state: ServiceStateView;
  stateLabel: string;
  waitReason?: string;
  closed: boolean;
  cancelled: boolean;
}

export interface ServicesMetricsView {
  totalToday: number;
  urgentCount: number;
  inProgressCount: number;
  unassignedCount: number;
  pendingFollowupCount: number;
}

export interface ServicesViewData {
  metrics: ServicesMetricsView;
  items: ServiceItemView[];
  pageSize: number;
  totalPages: number;
}

export interface OnTimeRecordView {
  position: number;
  technicianName: string;
  arrivalTime: string;
}

export interface WeeklyTardinessView {
  weekLabel: string;
  count: number;
  isCurrentWeek?: boolean;
}

export interface PunctualityViewData {
  onTimeCount: number;
  totalTeamCount: number;
  tardinessCountToday: number;
  totalTardinessMinutes: number;
  onTimeList: OnTimeRecordView[];
  weeklyTardinessHistory: WeeklyTardinessView[];
  anonymousTardinessBadge: number;
  longestStreak: {
    technicianName: string;
    consecutiveDays: number;
  };
  improvementNotice: {
    targetTardiness: number;
    entryTime: string;
    toleranceTime: string;
  };
}

export interface RankingContributorView {
  position: 1 | 2 | 3;
  technicianName: string;
  totalPoints: number;
  breakdown: {
    punctuality: number;
    attendance: number;
    training: number;
    services: number;
  };
  attitudeSubtotal: number;
  aptitudeSubtotal: number;
  dominantFactor: string;
  growthHighlight: {
    factor: string;
    gain: number;
  };
}

export interface RankingViewData {
  monthName: string;
  contributors: RankingContributorView[];
}

export interface MonthlyGoalMilestoneView {
  level: 'bronce' | 'plata' | 'oro' | 'meta';
  label: string;
  percentage: number;
  reached: boolean;
}

export interface MonthlyGoalViewData {
  monthName: string;
  progressPercentage: number;
  currentMilestone: string;
  nextMilestone: string;
  milestones: MonthlyGoalMilestoneView[];
}

export interface AnnouncementViewData {
  id: string;
  timeTag: string;
  title: string;
  description: string;
  responsibleGuides: string[];
  remainingSeconds?: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

export interface InternalActivityItemView {
  id: string;
  technicianName: string;
  activityTitle: string;
  state: EstadoActividadDb;
  stateLabel: string;
  nextStep: string;
}

export interface ActivityLogEntryView {
  id: string;
  activityId: string;
  authorName: string;
  action: AccionBitacoraDb;
  whatDidYouDo: string;
  pending: string;
  reason?: string;
  nextStep: string;
  createdAt: string;
}

export interface InternalActivitiesViewData {
  title: string;
  inProgressCount: number;
  pausedByServiceCount: number;
  readyForReviewCount: number;
  activities: InternalActivityItemView[];
  activityLog: ActivityLogEntryView[];
  availableToTake: {
    title: string;
    requirement: string;
  };
}

export interface ScreenTickerItemView {
  id: string;
  type: TipoMarquesinaDb;
  text: string;
  origin: OrigenMarquesinaDb;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

export interface ScreenSyncStatusView {
  connection: 'connected' | 'reconnecting' | 'disconnected';
  lastDataAt: string;
  lastErrorAt?: string;
  retryCount: number;
}

export interface ScreenAllViewData {
  screenState: ScreenStatePayload;
  services: ServicesViewData;
  punctuality: PunctualityViewData;
  ranking: RankingViewData;
  goal: MonthlyGoalViewData;
  announcement: AnnouncementViewData;
  announcements: AnnouncementViewData[];
  activities: InternalActivitiesViewData;
  tickerItems: ScreenTickerItemView[];
  lastDataAt: string;
  syncStatus: ScreenSyncStatusView;
}

export class GoalPatchDto {
  @ApiPropertyOptional({ example: 75, minimum: 0, maximum: 100 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  progressPercentage?: number;
}

export class AnnouncementPatchDto {
  @ApiPropertyOptional({ example: 'Reunión general de coordinación' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ example: 'Revisión de indicadores semanales.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ isArray: true, type: String })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  responsibleGuides?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  endsAt?: string;
}

export class TickerItemPatchDto {
  @ApiPropertyOptional({
    enum: ['urgente', 'alerta', 'anuncio', 'por_mejorar', 'logro'],
  })
  @IsIn(['urgente', 'alerta', 'anuncio', 'por_mejorar', 'logro'])
  type: TipoMarquesinaDb;

  @ApiPropertyOptional()
  @IsString()
  text: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  endsAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateScreenDataDto {
  @ApiPropertyOptional({ type: GoalPatchDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => GoalPatchDto)
  goal?: GoalPatchDto;

  @ApiPropertyOptional({ type: AnnouncementPatchDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AnnouncementPatchDto)
  announcement?: AnnouncementPatchDto;

  @ApiPropertyOptional({ type: [TickerItemPatchDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TickerItemPatchDto)
  tickerItems?: TickerItemPatchDto[];
}
