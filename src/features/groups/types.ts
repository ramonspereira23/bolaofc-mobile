/**
 * Shapes alinhados aos endpoints **não-admin** do backend `palpiteiros`.
 *
 * Referências:
 * - `GET /api/groups`                         (listMine)
 * - `GET /api/groups/mine`                    (listMineDetailed)
 * - `GET /api/groups/:id`                     (getById)
 * - `GET /api/groups/slug/:slug`              (getBySlug)
 * - `GET /api/groups/search?q=`               (search)
 * - `GET /api/groups/invite/:code`            (previewInvite)
 * - `POST /api/groups/:id/join`               (request to join)
 * - `POST /api/groups/:id/leave`              (leave)
 * - `GET /api/groups/:id/members`             (members)
 * - `PATCH /api/groups/:id/members/:userId`   (approve/reject/promote)
 * - `DELETE /api/groups/:id/members/:userId`  (remove/self-leave)
 * - `GET /api/groups/:id/competitions`        (group competitions)
 * - `PATCH /api/groups/:id/competitions`      (update group competitions)
 * - `POST /api/groups/:id/invite-code`        (regenerate invite code)
 */

export interface Group {
  id: string;
  name: string;
  slug?: string;
  description?: string | null;
  inviteCode?: string | null;
  membersCount?: number;
  memberCount?: number;
  isOwner?: boolean;
  isAdmin?: boolean;
  createdAt?: string;
}

export interface CreateGroupInput {
  name: string;
  description?: string;
}

export interface JoinGroupInput {
  /** Código de convite do grupo. */
  code: string;
}

export interface GroupCompetition {
  id: string;
  label: string;
  name: string;
  season: number;
}

export interface GroupListItem {
  id: string;
  name: string;
  slug: string;
  role: 'admin' | 'member' | string;
  memberCount: number;
  approvedMemberCount: number;
  competitionCount: number;
  pendingCount: number;
  competitions: GroupCompetition[];
}

export interface GroupBySlug {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  inviteCode: string | null;
  createdAt: string;
  isAdmin: boolean;
  isMember: boolean;
  memberCount: number;
  approvedMemberCount: number;
  competitions: GroupCompetition[];
}

export interface GroupSearchResult {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  memberCount: number;
  status: 'approved' | 'pending' | 'rejected' | null;
  role: 'admin' | 'member' | null;
}

export interface InvitePreview {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  memberCount: number;
}

export interface GroupMember {
  id: string;
  userId: string;
  name: string | null;
  email: string | null;
  image: string | null;
  role: 'admin' | 'member' | string;
  status: 'approved' | 'pending' | 'rejected' | string;
  joinedAt: string | null;
  createdAt: string;
}

export type MemberActionResult = {
  success: boolean;
  status?: 'approved' | 'rejected' | string;
  message?: string;
};
