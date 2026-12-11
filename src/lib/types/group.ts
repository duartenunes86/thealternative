import type { Timestamp, FirestoreDataConverter } from 'firebase/firestore';
import type { ImagesPreview } from './file';

export type GroupPrivacy = 'public' | 'private';

/**
 * A Facebook-style group. Members are kept on the group itself so one
 * array-contains query lists everyone's groups and the security rules can
 * check membership without extra reads.
 */
export type Group = {
  id: string;
  name: string;
  description: string;
  privacy: GroupPrivacy;
  createdBy: string;
  /** admins are always members too */
  admins: string[];
  members: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp | null;
};

export type GroupPost = {
  id: string;
  text: string;
  images: ImagesPreview | null;
  createdBy: string;
  likes: string[];
  comments: number;
  createdAt: Timestamp;
};

export type GroupComment = {
  id: string;
  text: string;
  createdBy: string;
  createdAt: Timestamp;
};

/** someone asking to join a private group; the doc id is their user id */
export type GroupRequest = {
  id: string;
  createdAt: Timestamp;
};

export const MAX_GROUP_NAME_LENGTH = 80;
export const MAX_GROUP_DESCRIPTION_LENGTH = 500;
export const MAX_GROUP_POST_LENGTH = 2000;
export const MAX_GROUP_COMMENT_LENGTH = 1000;

export function isGroupMember(group: Pick<Group, 'members'> | null, userId: string | undefined): boolean {
  return !!group && !!userId && group.members.includes(userId);
}

export function isGroupAdmin(group: Pick<Group, 'admins'> | null, userId: string | undefined): boolean {
  return !!group && !!userId && group.admins.includes(userId);
}

function converter<T extends { id: string }>(): FirestoreDataConverter<T> {
  return {
    toFirestore(data) {
      return { ...data };
    },
    fromFirestore(snapshot, options) {
      const { id } = snapshot;
      const data = snapshot.data(options);
      return { id, ...data } as T;
    }
  };
}

export const groupConverter = converter<Group>();
export const groupPostConverter = converter<GroupPost>();
export const groupCommentConverter = converter<GroupComment>();
export const groupRequestConverter = converter<GroupRequest>();
