const personalOrder = ['CommunityRating', 'Name', 'SortName'];
const sortValue = personalOrder.join(',');
const currentRoute = () => location.hash.split('?')[0].replace(/\.html$/i, '');
const parameters = () => new URLSearchParams(location.hash.split('?')[1]);

function moviesKey() {
    const id = parameters().get('topParentId');
    return currentRoute() === '#/movies' && /^[a-f\d-]{32,36}$/i.test(id || '') ? 'movies - ' + id : null;
}

// The Movies tab stores the complete view (including filters) under this key.
// Its storage listener reloads the grid and resets pagination on a sort change.
function updateMoviesMenu(label) {
    const key = moviesKey();
    const menu = document.querySelector('#sort-popover [role="menu"]');
    if (!key || !menu) return;
    const entries = menu.querySelectorAll('li[role="menuitem"]:not([data-pr-sort])');
    // Collections and other tabs on the same route have different sort menus.
    const tab = parameters().get('tab');
    if ((tab && tab !== '0') || !entries.length) return;
    let settings;
    try { settings = JSON.parse(localStorage.getItem(key)); } catch { return; }
    let entry = menu.querySelector('[data-pr-sort]');
    if (!entry) {
        entry = entries[0].cloneNode(true);
        entry.dataset.prSort = '';
        entry.tabIndex = -1;
        entry.removeAttribute('aria-selected');
        const text = entry.querySelector('.MuiListItemText-primary');
        const icon = entry.querySelector('.MuiListItemIcon-root');
        if (!text || !icon) return;
        icon.replaceChildren();
        text.textContent = label;
        entry.onclick = () => {
            const previous = JSON.parse(localStorage.getItem(key)) || {
                ShowTitle:true, ShowYear:true, ViewMode:'grid', ImageType:'Primary', CardLayout:false
            };
            const descending = String(previous.SortBy) !== sortValue || previous.SortOrder !== 'Descending';
            localStorage.setItem(key, JSON.stringify({...previous, SortBy:personalOrder,
                SortOrder:descending ? 'Descending' : 'Ascending', StartIndex:0}));
            window.dispatchEvent(new StorageEvent('local-storage', {key}));
        };
        entry.onkeydown = event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                entry.click();
            }
        };
        menu.append(entry);
    }
    const selected = String(settings?.SortBy) === sortValue;
    const arrow = selected ? (settings.SortOrder === 'Descending' ? '↓' : '↑') : '';
    const icon = entry.querySelector('.MuiListItemIcon-root');
    if (icon.textContent !== arrow) icon.textContent = arrow;
    entry.setAttribute('role','menuitemradio');
    entry.setAttribute('aria-checked',String(selected));
}

export function installMovieSort(api, label) {
    const original = api.getItems;
    let activeList;
    // The folder view does not know the label of an extra saved sort key.
    // Observe its request only to synchronize the caption; the server does the sorting.
    function getItems(user, query, ...rest) {
        if (currentRoute() === '#/list' && query?.SortBy && (query.ParentId || query.parentId || query.IncludeItemTypes)) {
            activeList = String(query.SortBy) === sortValue ? location.hash : null;
        }
        return original.call(this,user,query,...rest);
    }
    api.getItems = getItems;

    function sync() {
        if (currentRoute() === '#/movies') {
            updateMoviesMenu(label());
            return;
        }
        if (currentRoute() !== '#/list' || ![null,'Movie'].includes(parameters().get('type'))) return;
        if (activeList === location.hash) {
            for (const caption of document.querySelectorAll('.btnSortText')) {
                if (caption.getClientRects().length && caption.textContent !== label()) caption.textContent = label();
            }
        }
        for (const select of document.querySelectorAll('select.selectSortBy')) {
            if (select.querySelector('[data-pr-sort]')) continue;
            const community = [...select.options].find(option => option.value.startsWith('CommunityRating,'));
            if (!community) continue;
            const restore = select.selectedIndex < 0;
            const option = new Option(label(), sortValue);
            option.dataset.prSort = '';
            community.after(option);
            if (restore) select.value = sortValue;
        }
    }
    return {sync, dispose() {
        if (api.getItems === getItems) api.getItems = original;
        document.querySelectorAll('[data-pr-sort]').forEach(option => option.remove());
    }};
}
