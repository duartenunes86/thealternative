import { useState } from 'react';
import Link from 'next/link';
import cn from 'clsx';
import { toast } from 'react-hot-toast';
import { query, orderBy } from 'firebase/firestore';
import { useAuth } from '@lib/context/auth-context';
import { useCollection } from '@lib/hooks/useCollection';
import { groupCommentsCollection } from '@lib/firebase/collections';
import {
  likeGroupPost,
  deleteGroupPost,
  addGroupComment,
  deleteGroupComment
} from '@lib/firebase/groups';
import { formatDate } from '@lib/date';
import { MAX_GROUP_COMMENT_LENGTH } from '@lib/types/group';
import { UserAvatar } from '@components/user/user-avatar';
import { HeroIcon } from '@components/ui/hero-icon';
import type { FormEvent } from 'react';
import type { GroupPost as GroupPostType } from '@lib/types/group';
import type { User } from '@lib/types/user';

type GroupPostProps = {
  groupId: string;
  post: GroupPostType & { user: User };
  isMember: boolean;
  isAdmin: boolean;
};

export function GroupPost({ groupId, post, isMember, isAdmin }: GroupPostProps): JSX.Element {
  const { user } = useAuth();
  const me = user?.id ?? '';
  const [showComments, setShowComments] = useState(false);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);

  const liked = post.likes.includes(me);
  const author = post.user;

  const { data: comments } = useCollection(
    query(groupCommentsCollection(groupId, post.id), orderBy('createdAt', 'asc')),
    { includeUser: true, allowNull: true, disabled: !showComments }
  );

  const toggleLike = (): void => {
    if (!isMember) {
      toast('Join the group to like posts');
      return;
    }
    void likeGroupPost(groupId, post.id, me, !liked).catch(() =>
      toast.error('Could not update your like')
    );
  };

  const removePost = (): void => {
    void deleteGroupPost(groupId, post.id)
      .then(() => toast.success('Post deleted'))
      .catch(() => toast.error('Could not delete the post'));
  };

  const sendComment = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!comment.trim() || sending) return;
    setSending(true);
    try {
      await addGroupComment(groupId, post.id, me, comment);
      setComment('');
    } catch {
      toast.error('Your comment was not sent. Try again.');
    } finally {
      setSending(false);
    }
  };

  const canDeletePost = post.createdBy === me || isAdmin;

  return (
    <article className='border-b border-light-border px-4 py-3 dark:border-dark-border'>
      <div className='flex gap-3'>
        <UserAvatar src={author?.photoURL ?? ''} alt={author?.name ?? ''} username={author?.username} />
        <div className='min-w-0 flex-1'>
          <div className='flex items-center justify-between gap-2'>
            <p className='truncate'>
              <Link href={author ? `/user/${author.username}` : '#'}>
                <a className='font-bold hover:underline'>{author?.name ?? 'Someone'}</a>
              </Link>{' '}
              <span className='text-light-secondary dark:text-dark-secondary'>
                @{author?.username ?? ''} ·{' '}
                {post.createdAt ? formatDate(post.createdAt, 'tweet') : 'now'}
              </span>
            </p>
            {canDeletePost && (
              <button
                type='button'
                className='text-sm text-light-secondary hover:text-accent-red dark:text-dark-secondary'
                onClick={removePost}
              >
                Delete
              </button>
            )}
          </div>
          {post.text && <p className='whitespace-pre-wrap break-words'>{post.text}</p>}
          {!!post.images?.length && (
            <div className={cn('mt-2 grid gap-2', post.images.length > 1 && 'grid-cols-2')}>
              {post.images.map(({ id, src, alt }) => (
                <a key={id} href={src} target='_blank' rel='noreferrer'>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={alt}
                    className='max-h-96 w-full rounded-xl border border-light-border object-cover dark:border-dark-border'
                  />
                </a>
              ))}
            </div>
          )}
          <div className='mt-2 flex gap-6 text-sm text-light-secondary dark:text-dark-secondary'>
            <button
              type='button'
              className={cn('flex items-center gap-1 hover:text-accent-pink', liked && 'text-accent-pink')}
              onClick={toggleLike}
            >
              <HeroIcon className='h-5 w-5' iconName='HeartIcon' solid={liked} />
              {post.likes.length || ''} {liked ? 'Liked' : 'Like'}
            </button>
            <button
              type='button'
              className='flex items-center gap-1 hover:text-main-accent'
              onClick={(): void => setShowComments(!showComments)}
            >
              <HeroIcon className='h-5 w-5' iconName='ChatBubbleOvalLeftIcon' />
              {post.comments || ''} {post.comments === 1 ? 'Comment' : 'Comments'}
            </button>
          </div>
          {showComments && (
            <div className='mt-3 flex flex-col gap-2'>
              {(comments ?? []).map((c) => (
                <div key={c.id} className='group flex gap-2'>
                  <UserAvatar src={c.user?.photoURL ?? ''} alt={c.user?.name ?? ''} size={32} username={c.user?.username} />
                  <div className='min-w-0 rounded-2xl bg-light-line-reply/30 px-3 py-2 dark:bg-dark-line-reply/50'>
                    <p className='text-sm font-bold'>{c.user?.name ?? 'Someone'}</p>
                    <p className='whitespace-pre-wrap break-words text-sm'>{c.text}</p>
                  </div>
                  {(c.createdBy === me || isAdmin || post.createdBy === me) && (
                    <button
                      type='button'
                      className='hidden self-center text-xs text-light-secondary hover:text-accent-red
                                 group-hover:inline dark:text-dark-secondary'
                      onClick={(): void =>
                        void deleteGroupComment(groupId, post.id, c.id).catch(() =>
                          toast.error('Could not delete the comment')
                        )
                      }
                    >
                      Delete
                    </button>
                  )}
                </div>
              ))}
              {isMember ? (
                <form className='flex gap-2' onSubmit={sendComment}>
                  <input
                    className='flex-1 rounded-full border border-light-border bg-transparent px-4 py-1.5 text-sm
                               outline-none focus:border-main-accent dark:border-dark-border'
                    maxLength={MAX_GROUP_COMMENT_LENGTH}
                    placeholder='Write a comment…'
                    value={comment}
                    onChange={({ target: { value } }): void => setComment(value)}
                  />
                  <button
                    type='submit'
                    className='text-sm font-bold text-main-accent disabled:opacity-50'
                    disabled={!comment.trim() || sending}
                  >
                    Send
                  </button>
                </form>
              ) : (
                <p className='text-sm text-light-secondary dark:text-dark-secondary'>
                  Join the group to comment.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
