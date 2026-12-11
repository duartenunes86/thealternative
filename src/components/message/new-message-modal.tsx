import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { toast } from 'react-hot-toast';
import { useAuth } from '@lib/context/auth-context';
import { useArrayDocument } from '@lib/hooks/useArrayDocument';
import { usersCollection } from '@lib/firebase/collections';
import { openConversation } from '@lib/firebase/utils';
import { Modal } from '@components/modal/modal';
import { UserAvatar } from '@components/user/user-avatar';
import { Loading } from '@components/ui/loading';

type Person = { id: string; name: string; username: string; photoURL: string | null };
type SearchResults = { people?: Person[] };

/**
 * Pick someone to message: people you follow are listed straight away, and
 * typing searches everyone by name or username.
 */
export function NewMessageModal({
  open,
  closeModal
}: {
  open: boolean;
  closeModal: () => void;
}): JSX.Element {
  const { user } = useAuth();
  const router = useRouter();
  const me = user?.id ?? '';

  const [text, setText] = useState('');
  const [results, setResults] = useState<Person[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);

  const connections = useMemo(
    () => Array.from(new Set([...(user?.following ?? []), ...(user?.followers ?? [])])).filter((id) => id !== me),
    [user, me]
  );

  const { data: known } = useArrayDocument(connections, usersCollection, {
    disabled: !open || !connections.length
  });

  useEffect(() => {
    const q = text.trim();
    if (!q) {
      setResults(null);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then((res) => res.json() as Promise<SearchResults>)
        .then((data) => setResults((data.people ?? []).filter((p) => p.id !== me)))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 300);
    return (): void => clearTimeout(timer);
  }, [text, me]);

  const list: Person[] = results ?? (known ?? []);

  const start = async (person: Person): Promise<void> => {
    if (opening) return;
    setOpening(person.id);
    try {
      const id = await openConversation(me, person.id);
      closeModal();
      setText('');
      await router.push(`/messages/${id}`);
    } catch {
      toast.error('Could not open the conversation');
    } finally {
      setOpening(null);
    }
  };

  return (
    <Modal
      className='flex items-start justify-center'
      modalClassName='bg-main-background rounded-2xl max-w-lg w-full mt-8 overflow-hidden'
      open={open}
      closeModal={closeModal}
    >
      <div className='flex flex-col'>
        <div className='border-b border-light-border px-4 py-3 dark:border-dark-border'>
          <h2 className='mb-2 text-xl font-bold'>New message</h2>
          <input
            className='w-full rounded-full border border-light-border bg-transparent px-4 py-2 outline-none
                       focus:border-main-accent dark:border-dark-border'
            placeholder='Search people'
            value={text}
            onChange={({ target: { value } }): void => setText(value)}
            autoFocus
          />
        </div>
        <div className='max-h-[60vh] overflow-y-auto'>
          {searching && <Loading className='my-4' />}
          {!searching && !list.length && (
            <p className='p-6 text-center text-light-secondary dark:text-dark-secondary'>
              {text.trim() ? 'No one found.' : 'Type a name to find someone.'}
            </p>
          )}
          {!searching &&
            list.map((person) => (
              <button
                key={person.id}
                type='button'
                className='flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-light-primary/5
                           disabled:opacity-60 dark:hover:bg-dark-primary/5'
                disabled={!!opening}
                onClick={(): void => void start(person)}
              >
                <UserAvatar src={person.photoURL ?? ''} alt={person.name} />
                <span className='min-w-0 flex-1'>
                  <span className='block truncate font-bold'>{person.name}</span>
                  <span className='block truncate text-sm text-light-secondary dark:text-dark-secondary'>
                    @{person.username}
                  </span>
                </span>
                {opening === person.id && <Loading iconClassName='h-5 w-5' />}
              </button>
            ))}
        </div>
      </div>
    </Modal>
  );
}
