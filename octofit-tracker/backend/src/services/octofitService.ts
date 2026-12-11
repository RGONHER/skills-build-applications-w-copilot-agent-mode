import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid activity'), { status: 400 });
  }

  const activity = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };

  if (
    typeof activity.userId !== 'string'
    || !mongoose.isValidObjectId(activity.userId)
    || typeof activity.teamId !== 'string'
    || !mongoose.isValidObjectId(activity.teamId)
    || typeof activity.type !== 'string'
    || activity.type.trim() === ''
    || typeof activity.minutes !== 'number'
    || !Number.isFinite(activity.minutes)
    || activity.minutes <= 0
  ) {
    throw Object.assign(new Error('Invalid activity'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(activity.userId).lean(),
    Team.findById(activity.teamId).lean(),
  ]);

  if (!user || !team) {
    throw Object.assign(new Error('Activity references a missing user or team'), { status: 404 });
  }

  return Activity.create({
    user: user._id,
    team: team._id,
    type: activity.type.trim(),
    minutes: activity.minutes,
    points: activity.minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') {
    throw Object.assign(new Error('Invalid team'), { status: 400 });
  }

  const teamInput = input as {
    name?: unknown;
    mascot?: unknown;
    members?: unknown;
  };

  if (
    typeof teamInput.name !== 'string'
    || teamInput.name.trim() === ''
    || typeof teamInput.mascot !== 'string'
    || teamInput.mascot.trim() === ''
  ) {
    throw Object.assign(new Error('Invalid team'), { status: 400 });
  }

  if (teamInput.members !== undefined && !Array.isArray(teamInput.members)) {
    throw Object.assign(new Error('Invalid team members'), { status: 400 });
  }

  const memberIds = teamInput.members as unknown[] | undefined;
  if (memberIds?.some((memberId) => typeof memberId !== 'string' || !mongoose.isValidObjectId(memberId))) {
    throw Object.assign(new Error('Invalid team members'), { status: 400 });
  }

  const userIds = [...new Set(memberIds?.map((memberId) => new mongoose.Types.ObjectId(memberId as string).toString()) ?? [])]
    .map((memberId) => new mongoose.Types.ObjectId(memberId));
  if (userIds.length > 0) {
    const existingUsers = await User.find({ _id: { $in: userIds } }).select('_id').lean();
    if (existingUsers.length !== userIds.length) {
      throw Object.assign(new Error('Team references a missing user'), { status: 404 });
    }
  }

  const team = await Team.create({
    name: teamInput.name.trim(),
    mascot: teamInput.mascot.trim(),
    members: userIds,
  });

  if (userIds.length > 0) {
    await Team.updateMany(
      { _id: { $ne: team._id }, members: { $in: userIds } },
      { $pull: { members: { $in: userIds } } },
    );
    await User.updateMany(
      { _id: { $in: userIds } },
      { $set: { team: team._id } },
    );
  }

  return team;
}

export async function getLeaderboard() {
  const teams = await Activity.aggregate([
    {
      $group: {
        _id: '$team',
        totalPoints: { $sum: '$points' },
      },
    },
    { $sort: { totalPoints: -1, _id: 1 } },
  ]);

  const teamIds = teams.map((entry) => entry._id);
  const teamDocuments = await Team.find({ _id: { $in: teamIds } }).lean();
  const teamNames = new Map(
    teamDocuments.map((team) => [team._id.toString(), team.name]),
  );

  return teams
    .filter((entry) => teamNames.has(entry._id.toString()))
    .map((entry, index) => ({
      teamName: teamNames.get(entry._id.toString()),
      totalPoints: entry.totalPoints,
      rank: index + 1,
    }));
}

export async function suggestWorkouts(userEmail: string) {
  if (typeof userEmail !== 'string' || userEmail.trim() === '') {
    throw Object.assign(new Error('Invalid user email'), { status: 400 });
  }

  const user = await User.findOne({ email: userEmail.trim() }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const latestActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();

  const activityType = latestActivity?.type?.toLowerCase() ?? '';
  let focus = user.fitnessGoal;
  let matchedActivity = false;

  if (activityType.includes('strength')) {
    focus = 'strength';
    matchedActivity = true;
  } else if (activityType.includes('run') || activityType.includes('cycle') || activityType.includes('endurance')) {
    focus = 'endurance';
    matchedActivity = true;
  }

  const workouts = await Workout.find({ focus }).lean();
  const reason = latestActivity && matchedActivity
    ? `Matched to your ${latestActivity.type} activity`
    : `Matched to your ${focus} fitness goal`;

  return workouts.map((workout) => ({ ...workout, reason }));
}

export { User };
