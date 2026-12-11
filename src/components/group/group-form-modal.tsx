import { useState } from 'react';
import cn from 'clsx';
import { toast } from 'react-hot-toast';
import { Modal } from '@components/modal/modal';
import { Button } from '@components/ui/button';
import {
  MAX_GROUP_NAME_LENGTH,
  MAX_GROUP_DESCRIPTION_LENGTH
} from '@lib/types/group';
import type { FormEvent } from 'react';
import type { GroupPrivacy } from '@lib/types/group';

export type GroupFormData = {
  name: string;
  description: string;
  privacy: GroupPrivacy;
};

type GroupFormModalProps = {
  open: boolean;
  title: string;
  submitLabel: string;
  initial?: GroupFormData;
  closeModal: () => void;
  onSubmit: (data: GroupFormData) => Promise<void>;
};

const privacyOptions: { value: GroupPrivacy; label: string; description: string }[] = [
  {
    value: 'public',
    label: 'Public',
    description: 'Anyone can see the posts and join straight away.'
  },
  {
    value: 'private',
    label: 'Private',
    description: 'Only members see the posts. People ask to join and an admin approves them.'
  }
];

export function GroupFormModal({
  open,
  title,
  submitLabel,
  initial,
  closeModal,
  onSubmit
}: GroupFormModalProps): JSX.Element {
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [privacy, setPrivacy] = useState<GroupPrivacy>(initial?.privacy ?? 'public');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSubmit({ name, description, privacy });
      closeModal();
    } catch {
      toast.error('Could not save the group. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      modalClassName='bg-main-background rounded-2xl max-w-lg w-full p-6'
      open={open}
      closeModal={closeModal}
    >
      <form className='flex flex-col gap-4' onSubmit={handleSubmit}>
        <h2 className='text-xl font-bold'>{title}</h2>
        <label className='flex flex-col gap-1'>
          <span className='text-sm font-medium'>Group name</span>
          <input
            className='rounded-md border border-light-border bg-transparent px-3 py-2 outline-none
                       focus:border-main-accent dark:border-dark-border'
            maxLength={MAX_GROUP_NAME_LENGTH}
            value={name}
            placeholder='e.g. London Gardeners'
            onChange={({ target: { value } }): void => setName(value)}
            autoFocus
            required
          />
        </label>
        <label className='flex flex-col gap-1'>
          <span className='text-sm font-medium'>Description</span>
          <textarea
            className='min-h-[90px] resize-y rounded-md border border-light-border bg-transparent px-3 py-2
                       outline-none focus:border-main-accent dark:border-dark-border'
            maxLength={MAX_GROUP_DESCRIPTION_LENGTH}
            value={description}
            placeholder='What is this group about?'
            onChange={({ target: { value } }): void => setDescription(value)}
          />
        </label>
        <fieldset className='flex flex-col gap-2'>
          <legend className='mb-1 text-sm font-medium'>Privacy</legend>
          {privacyOptions.map((option) => (
            <label
              key={option.value}
              className={cn(
                'flex cursor-pointer gap-3 rounded-md border px-3 py-2',
                privacy === option.value
                  ? 'border-main-accent'
                  : 'border-light-border dark:border-dark-border'
              )}
            >
              <input
                type='radio'
                name='privacy'
                className='mt-1'
                checked={privacy === option.value}
                onChange={(): void => setPrivacy(option.value)}
              />
              <span>
                <span className='block font-bold'>{option.label}</span>
                <span className='block text-sm text-light-secondary dark:text-dark-secondary'>
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className='flex justify-end gap-2'>
          <Button
            className='border border-light-line-reply px-4 py-1.5 font-bold hover:bg-light-primary/10
                       dark:border-light-secondary dark:hover:bg-dark-primary/10'
            onClick={closeModal}
          >
            Cancel
          </Button>
          <Button
            type='submit'
            className='bg-main-accent px-4 py-1.5 font-bold text-white hover:brightness-90 disabled:brightness-75'
            disabled={!name.trim()}
            loading={saving}
          >
            {submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
