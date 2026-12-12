/*
 * Copyright 2026 Adobe Systems Incorporated
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

export default function assignmentPicker({
  input, list, status, loadTargets, select,
}) {
  let targets = null;
  let label = '';
  let loading = false;
  let open = false;
  let active = 0;
  let choices = [];
  let version = 0;
  const close = () => {
    open = false;
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const choose = (target) => {
    label = target.name;
    input.value = label;
    input.setCustomValidity('');
    let ids = [];
    if (target.type === 'group') ids = target.memberIds;
    else if (target.type === 'user') ids = [target.id];
    select(ids);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    close();
    input.focus();
  };
  const render = () => {
    const query = input.value === label ? '' : input.value.trim().toLocaleLowerCase();
    choices = targets ? [
      { name: 'Unassigned', type: 'none' }, ...targets,
    ].filter((target) => target.name.toLocaleLowerCase().includes(query)) : [];
    active = Math.min(active, Math.max(0, choices.length - 1));
    list.replaceChildren();
    choices.forEach((target, index) => {
      const option = document.createElement('div');
      option.id = `${list.id}-${index}`;
      option.className = 'assignment-option';
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(index === active));
      const name = document.createElement('span');
      name.textContent = target.name;
      const type = document.createElement('span');
      type.className = 'assignment-type';
      if (target.type === 'group') type.textContent = `Group - ${target.memberIds.length} users`;
      else if (target.type === 'user') type.textContent = 'User';
      option.append(name, type);
      option.addEventListener('pointerdown', (event) => event.preventDefault());
      option.addEventListener('click', () => choose(target));
      list.append(option);
    });
    list.hidden = !open || input.disabled || !choices.length;
    input.setAttribute('aria-expanded', String(!list.hidden));
    if (!list.hidden) {
      input.setAttribute('aria-activedescendant', `${list.id}-${active}`);
      const option = list.children[active];
      if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
      else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
      }
    } else input.removeAttribute('aria-activedescendant');
    if (!loading && targets) status.textContent = open && !choices.length ? 'No matching users or groups.' : '';
  };
  const show = async () => {
    if (input.disabled) return;
    open = true;
    render();
    if (targets || loading) return;
    loading = true;
    status.textContent = 'Loading Workfront users and groups...';
    const requestVersion = version;
    try {
      const result = await loadTargets();
      if (requestVersion === version) targets = result;
    } catch (error) {
      if (requestVersion === version) {
        status.textContent = `${error.message} Type or reopen the dropdown to retry.`;
      }
    } finally {
      if (requestVersion === version) {
        loading = false;
        render();
      }
    }
  };
  input.addEventListener('focus', show);
  input.addEventListener('click', show);
  input.addEventListener('blur', close);
  input.addEventListener('input', () => {
    input.setCustomValidity(input.value === label ? '' : 'Select a user, group, or Unassigned from the dropdown.');
    active = 0;
    show();
  });
  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      if (!open) show();
      else if (choices.length) {
        active = (active + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
        render();
      }
    } else if (event.key === 'Enter' && !list.hidden) {
      event.preventDefault();
      choose(choices[active]);
    } else if (event.key === 'Tab') close();
  });
  return {
    close,
    reset(value) {
      version += 1;
      targets = null;
      loading = false;
      status.textContent = '';
      label = value;
      input.value = value;
      input.setCustomValidity('');
      close();
    },
  };
}
