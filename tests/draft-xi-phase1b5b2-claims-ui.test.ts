import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import type { Participant } from "../src/engine/draft-xi/types.ts";
import {
  filterEligibleFriendsForClaim,
  getClaimStatusLabel,
  getEligibleGuestSeats,
  resolveSeatInvitationSummary,
} from "../src/lib/claims/presentation.ts";
import type { ClaimInvitationItem } from "../src/lib/claims/types.ts";
import type { PublicFriendProfile } from "../src/lib/friends/types.ts";

const REPO_ROOT = process.cwd();
const HOST_ID = "11111111-1111-4111-8111-111111111111";
const FRIEND_A = "22222222-2222-4222-8222-222222222222";
const FRIEND_B = "33333333-3333-4333-8333-333333333333";

function makeParticipant(overrides: Partial<Participant> = {}): Participant {
  return {
    id: "p-1",
    seatIndex: 0,
    name: "Host Skipper",
    crestId: "india",
    participantKind: "registered_host",
    userId: HOST_ID,
    board: {},
    ...overrides,
  };
}

function makeInvitation(overrides: Partial<ClaimInvitationItem> = {}): ClaimInvitationItem {
  return {
    id: "inv-1",
    scope: "match",
    matchId: "m-1",
    tournamentId: null,
    seatIndex: 1,
    hostUserId: HOST_ID,
    recipientUserId: FRIEND_A,
    status: "pending",
    expiresAt: "2026-12-14T10:00:00.000Z",
    respondedAt: null,
    resendCount: 0,
    createdAt: "2026-12-07T10:00:00.000Z",
    updatedAt: "2026-12-07T10:00:00.000Z",
    counterparty: {
      id: FRIEND_A,
      username: "wp_test_beta",
      displayName: "Willow Test Beta",
      avatarUrl: null,
    },
    ...overrides,
  };
}

const SAMPLE_FRIENDS: PublicFriendProfile[] = [
  {
    id: FRIEND_A,
    username: "wp_test_beta",
    displayName: "Willow Test Beta",
    avatarUrl: null,
  },
  {
    id: FRIEND_B,
    username: "virat_chase",
    displayName: "Virat Chase",
    avatarUrl: null,
  },
];

describe("Phase 1B.5b.2.2.3 — Claim Invitation UI & Flow", () => {
  it("identifies only eligible unclaimed local_guest seats and excludes host/claimed seats", () => {
    const participants: Participant[] = [
      makeParticipant({ seatIndex: 0, participantKind: "registered_host", userId: HOST_ID }),
      makeParticipant({
        id: "p-2",
        seatIndex: 1,
        name: "Guest Two",
        participantKind: "local_guest",
        userId: null,
      }),
      makeParticipant({
        id: "p-3",
        seatIndex: 2,
        name: "Claimed Three",
        participantKind: "registered_claimed",
        userId: FRIEND_B,
      }),
    ];

    const eligible = getEligibleGuestSeats(participants, 0);
    assert.equal(eligible.length, 1);
    assert.equal(eligible[0]!.seatIndex, 1);
    assert.equal(eligible[0]!.displayName, "Guest Two");
  });

  it("resolves outgoing invitation summary states and enforces valid resend/revoke/invite rules", () => {
    assert.equal(getClaimStatusLabel("unclaimed"), "Unclaimed");
    assert.equal(getClaimStatusLabel("pending"), "Pending");
    assert.equal(getClaimStatusLabel("accepted"), "Claimed");
    assert.equal(getClaimStatusLabel("declined"), "Declined");
    assert.equal(getClaimStatusLabel("revoked"), "Revoked");
    assert.equal(getClaimStatusLabel("expired"), "Expired");

    const unclaimed = resolveSeatInvitationSummary(1, []);
    assert.equal(unclaimed.status, "unclaimed");
    assert.equal(unclaimed.canInviteNew, true);
    assert.equal(unclaimed.canResend, false);
    assert.equal(unclaimed.canRevoke, false);

    const pending = resolveSeatInvitationSummary(1, [makeInvitation({ status: "pending" })]);
    assert.equal(pending.status, "pending");
    assert.equal(pending.canInviteNew, false);
    assert.equal(pending.canResend, true);
    assert.equal(pending.canRevoke, true);

    const accepted = resolveSeatInvitationSummary(1, [makeInvitation({ status: "accepted" })]);
    assert.equal(accepted.isClaimed, true);
    assert.equal(accepted.canInviteNew, false);
    assert.equal(accepted.canResend, false);
    assert.equal(accepted.canRevoke, false);

    const expired = resolveSeatInvitationSummary(1, [makeInvitation({ status: "expired" })]);
    assert.equal(expired.canInviteNew, true);
    assert.equal(expired.canResend, true);
    assert.equal(expired.canRevoke, false);

    const declined = resolveSeatInvitationSummary(1, [makeInvitation({ status: "declined" })]);
    assert.equal(declined.canInviteNew, true);
    assert.equal(declined.canResend, false);
    assert.equal(declined.canRevoke, false);

    const revoked = resolveSeatInvitationSummary(1, [makeInvitation({ status: "revoked" })]);
    assert.equal(revoked.canInviteNew, true);
    assert.equal(revoked.canResend, false);
    assert.equal(revoked.canRevoke, false);
  });

  it("filters out friends already claimed or pending on the seat in selector options", () => {
    const invitations: ClaimInvitationItem[] = [
      makeInvitation({ seatIndex: 1, recipientUserId: FRIEND_A, status: "pending" }),
      makeInvitation({ id: "inv-2", seatIndex: 2, recipientUserId: FRIEND_B, status: "accepted" }),
    ];

    const availableForSeat1 = filterEligibleFriendsForClaim(SAMPLE_FRIENDS, 1, invitations);
    assert.equal(availableForSeat1.length, 0);

    const availableForSeat3 = filterEligibleFriendsForClaim(SAMPLE_FRIENDS, 3, invitations);
    assert.deepEqual(
      availableForSeat3.map((f) => f.id),
      [FRIEND_A],
    );
  });

  it("verifies host results integration, tournament single-scope invite, query invalidation, themes, and safety", () => {
    const resultsSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "routes", "draft-xi", "results.tsx"),
      "utf8",
    );
    const panelSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "draft-xi", "claim-seat-invitations-panel.tsx"),
      "utf8",
    );
    const dialogSrc = fs.readFileSync(
      path.join(
        REPO_ROOT,
        "src",
        "components",
        "notifications",
        "claim-invitation-preview-dialog.tsx",
      ),
      "utf8",
    );
    const queriesSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "lib", "claims", "queries.ts"),
      "utf8",
    );
    const accountMenuSrc = fs.readFileSync(
      path.join(REPO_ROOT, "src", "components", "auth", "account-menu.tsx"),
      "utf8",
    );

    // Host panel only shown for saved match/completed tournament when eligible host
    assert.match(resultsSrc, /<ClaimSeatInvitationsPanel/);
    assert.match(resultsSrc, /scope=\{isTournamentComplete \? "tournament" : "match"\}/);
    assert.match(panelSrc, /isEligibleHost && isSaved && targetId && guestSeats\.length > 0/);
    assert.match(panelSrc, /3-Match Tournament/);

    // Dialog confirmation step, actionable gating, and no other-seat leakage
    assert.match(dialogSrc, /preview\?\.isActionable/);
    assert.match(dialogSrc, /Confirm Claim/);
    assert.match(dialogSrc, /Accept Seat/);
    assert.match(dialogSrc, /Decline/);

    // Query invalidation & signout cleanup
    assert.match(queriesSrc, /enabled:\s*Boolean\(/);
    assert.match(
      queriesSrc,
      /queryClient\.invalidateQueries\(\{\s*queryKey:\s*claimKeys\.all\s*\}\)/,
    );
    assert.match(
      queriesSrc,
      /queryClient\.invalidateQueries\(\{\s*queryKey:\s*notificationKeys\.all\s*\}\)/,
    );
    assert.match(queriesSrc, /queryKey:\s*\["matches"\]/);
    assert.match(queriesSrc, /queryKey:\s*\["tournaments"\]/);
    assert.match(accountMenuSrc, /claimKeys\.all/);

    // Pavilion Day & Floodlit Night semantic tokens + mobile responsiveness
    assert.match(panelSrc, /bg-surface/);
    assert.match(panelSrc, /bg-surface-raised/);
    assert.match(panelSrc, /sm:flex-row/);
    assert.match(dialogSrc, /max-h-\[90dvh\]/);
    assert.match(dialogSrc, /sm:grid-cols-2/);

    // No direct browser table access
    assert.doesNotMatch(panelSrc, /\.from\(/);
    assert.doesNotMatch(dialogSrc, /\.from\(/);
    assert.doesNotMatch(queriesSrc, /\.from\(/);
  });
});
