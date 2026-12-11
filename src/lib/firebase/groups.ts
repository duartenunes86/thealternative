import {
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  getDocs,
  increment,
  writeBatch,
  arrayUnion,
  arrayRemove,
  serverTimestamp
} from 'firebase/firestore';
import { db } from './app';
import {
  groupsCollection,
  groupPostsCollection,
  groupCommentsCollection,
  groupRequestsCollection
} from './collections';
import {
  MAX_GROUP_NAME_LENGTH,
  MAX_GROUP_DESCRIPTION_LENGTH,
  MAX_GROUP_POST_LENGTH,
  MAX_GROUP_COMMENT_LENGTH
} from '@lib/types/group';
import type { GroupPrivacy } from '@lib/types/group';
import type { ImagesPreview } from '@lib/types/file';

const groupRef = (groupId: string): ReturnType<typeof doc> => doc(db, 'groups', groupId);

export async function createGroup(
  userId: string,
  data: { name: string; description: string; privacy: GroupPrivacy }
): Promise<string> {
  const ref = await addDoc(groupsCollection, {
    name: data.name.trim().slice(0, MAX_GROUP_NAME_LENGTH),
    description: data.description.trim().slice(0, MAX_GROUP_DESCRIPTION_LENGTH),
    privacy: data.privacy,
    createdBy: userId,
    admins: [userId],
    members: [userId],
    createdAt: serverTimestamp(),
    updatedAt: null
  } as never);

  return ref.id;
}

export async function updateGroup(
  groupId: string,
  data: { name: string; description: string; privacy: GroupPrivacy }
): Promise<void> {
  await updateDoc(groupRef(groupId), {
    name: data.name.trim().slice(0, MAX_GROUP_NAME_LENGTH),
    description: data.description.trim().slice(0, MAX_GROUP_DESCRIPTION_LENGTH),
    privacy: data.privacy,
    updatedAt: serverTimestamp()
  });
}

/** Deletes the group and everything in it that the client can reach. */
export async function deleteGroup(groupId: string): Promise<void> {
  const posts = await getDocs(groupPostsCollection(groupId));

  for (const post of posts.docs) {
    const comments = await getDocs(groupCommentsCollection(groupId, post.id));
    const batch = writeBatch(db);
    comments.docs.forEach((comment) => batch.delete(comment.ref));
    batch.delete(post.ref);
    await batch.commit();
  }

  const requests = await getDocs(groupRequestsCollection(groupId));
  const batch = writeBatch(db);
  requests.docs.forEach((request) => batch.delete(request.ref));
  batch.delete(groupRef(groupId));
  await batch.commit();
}

/** Public groups: anyone can join straight away. */
export async function joinGroup(groupId: string, userId: string): Promise<void> {
  await updateDoc(groupRef(groupId), { members: arrayUnion(userId) });
}

export async function leaveGroup(groupId: string, userId: string): Promise<void> {
  await updateDoc(groupRef(groupId), {
    members: arrayRemove(userId),
    admins: arrayRemove(userId)
  });
}

/** Private groups: ask the admins to let you in. */
export async function requestToJoin(groupId: string, userId: string): Promise<void> {
  await setDoc(doc(groupRequestsCollection(groupId), userId), {
    createdAt: serverTimestamp()
  } as never);
}

export async function cancelRequest(groupId: string, userId: string): Promise<void> {
  await deleteDoc(doc(groupRequestsCollection(groupId), userId));
}

export async function approveRequest(groupId: string, userId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.update(groupRef(groupId), { members: arrayUnion(userId) });
  batch.delete(doc(groupRequestsCollection(groupId), userId));
  await batch.commit();
}

export async function removeMember(groupId: string, userId: string): Promise<void> {
  await updateDoc(groupRef(groupId), {
    members: arrayRemove(userId),
    admins: arrayRemove(userId)
  });
}

export async function setGroupAdmin(
  groupId: string,
  userId: string,
  admin: boolean
): Promise<void> {
  await updateDoc(groupRef(groupId), {
    admins: admin ? arrayUnion(userId) : arrayRemove(userId)
  });
}

export async function createGroupPost(
  groupId: string,
  userId: string,
  text: string,
  images: ImagesPreview | null
): Promise<void> {
  await addDoc(groupPostsCollection(groupId), {
    text: text.trim().slice(0, MAX_GROUP_POST_LENGTH),
    images,
    createdBy: userId,
    likes: [],
    comments: 0,
    createdAt: serverTimestamp()
  } as never);
}

export async function deleteGroupPost(groupId: string, postId: string): Promise<void> {
  const comments = await getDocs(groupCommentsCollection(groupId, postId));
  const batch = writeBatch(db);
  comments.docs.forEach((comment) => batch.delete(comment.ref));
  batch.delete(doc(groupPostsCollection(groupId), postId));
  await batch.commit();
}

export async function likeGroupPost(
  groupId: string,
  postId: string,
  userId: string,
  like: boolean
): Promise<void> {
  await updateDoc(doc(groupPostsCollection(groupId), postId), {
    likes: like ? arrayUnion(userId) : arrayRemove(userId)
  });
}

export async function addGroupComment(
  groupId: string,
  postId: string,
  userId: string,
  text: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(groupCommentsCollection(groupId, postId)), {
    text: text.trim().slice(0, MAX_GROUP_COMMENT_LENGTH),
    createdBy: userId,
    createdAt: serverTimestamp()
  } as never);
  batch.update(doc(groupPostsCollection(groupId), postId), {
    comments: increment(1)
  });
  await batch.commit();
}

export async function deleteGroupComment(
  groupId: string,
  postId: string,
  commentId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(groupCommentsCollection(groupId, postId), commentId));
  batch.update(doc(groupPostsCollection(groupId), postId), {
    comments: increment(-1)
  });
  await batch.commit();
}
