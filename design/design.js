/**
 * ProtestHub /design/ メインスクリプト
 * - サムネイル表示: images/*.webp（軽量）
 * - モーダル大画像 / ダウンロード / 印刷: images/*.png（高品質）
 * - 全機能保持: セット表示・ソート・モーダル・印刷・ネプリ・シェア・OGP動的書き換え
 */

document.addEventListener('DOMContentLoaded', () => {
    // 作家専用ページ（xxx.html / ?by=xxx）を持つ作家リスト
    const AUTHOR_PAGES = [
        'protesthub_jp',
        'indigorosa33',
        'hiwkbnn'
    ];

    // ファイル名からシリーズID（例: pl-000042）を取得
    function getSeriesId(poster) {
        if (poster.id) return poster.id;
        const m = poster.file && poster.file.match(/([a-z]{2}-\d{6})/i);
        return m ? m[1] : null;
    }

    // set列の値（例: "1", "1*", "2*"）を解析し、セット番号と親指定フラグ(*)を返す
    function parseSetInfo(setVal) {
        if (setVal === undefined || setVal === null) return null;
        const raw = String(setVal).trim();
        if (!raw) return null;
        const isMain = raw.endsWith("*");
        const groupId = (isMain ? raw.slice(0, -1) : raw).trim();
        if (!groupId) return null;
        return { groupId, isMain };
    }

    // セット識別キー（例: "pl-000042__set_1"）を返す
    function getSetKey(poster) {
        const setInfo = parseSetInfo(poster.set);
        if (!setInfo) return null;
        const seriesId = getSeriesId(poster);
        return seriesId ? `${seriesId}__set_${setInfo.groupId}` : null;
    }

    // 同一デザイン識別キー（セット作品ならセットキー、通常作品ならID＋タイトル）を返す
    function getDesignKey(poster) {
        const setKey = getSetKey(poster);
        if (setKey) return setKey;
        const seriesId = getSeriesId(poster) || poster.file;
        return `${seriesId}__${poster.title || ''}`;
    }

    let posters = typeof POSTERS_DATA !== 'undefined' ? POSTERS_DATA : [];
    // wall="1" が設定されている作家を自動検出（その作家は wall="1" のみ通常ウォールに表示）
    const authorsWithWallFlag = new Set(
        posters.filter(p => p.wall === "1" || p.wall === 1).map(p => p.by)
    );
    let filteredPosters = [...posters];
    let activePoster = null;
    let activeColor = null;
    let activeAuthor = new URLSearchParams(window.location.search).get('by') || null;
    let activeTag = null;

    // サムネイル用（.webp）とフル画像用（元ファイル名そのまま）のルートを分離
    const imageRoot = "images/";

    // ファイル名の拡張子を .webp に変換する関数（サムネイル用）
    function toWebp(filename) {
        return filename.replace(/\.[^/.]+$/, ".webp");
    }

    const wall = document.querySelector("#wall");
    const search = document.querySelector("#search");
    const category = document.querySelector("#category");
    const colorChips = document.querySelectorAll(".color-chip");
    const modal = document.querySelector("#modal");
    const modalImage = document.querySelector("#modal-image");
    const modalTitle = document.querySelector("#modal-title");
    const modalFile = document.querySelector("#modal-file");
    const modalTag = document.querySelector("#modal-tag");
    const modalDescription = document.querySelector("#modal-description");
    const creatorLink = document.querySelector("#creator-link");
    const modalDownload = document.querySelector("#modal-download");
    const closeButton = document.querySelector("#close");
    const rightsAgree = document.querySelector("#rights-agree");
    const shareXButton = document.querySelector("#share-x");
    const shareFacebookButton = document.querySelector("#share-facebook");
    const shareInstagramButton = document.querySelector("#share-instagram");
    const printButton = document.querySelector("#print");
    const shareStatus = document.querySelector("#share-status");
    const authorTitle = document.querySelector("#author-title");
    const sortSelect = document.querySelector("#sort");

    colorChips.forEach(chip => {
        chip.addEventListener("click", () => {
            const color = chip.getAttribute("data-color");
            if (activeColor === color) {
                activeColor = null;
                chip.classList.remove("active");
            } else {
                colorChips.forEach(c => c.classList.remove("active"));
                chip.classList.add("active");
                activeColor = color;
            }
            resetWall();
        });
    });

    function openPoster(poster) {
        // モーダル大画像はフルサイズ PNG を使用
        const src = imageRoot + poster.file;
        activePoster = poster;
        modalImage.src = src;
        modalImage.alt = poster.title;

        modalTitle.textContent = poster.title;
        modalFile.textContent = poster.file;
        modalTag.textContent = [poster.cat, ...(poster.tags || [])].join(" / ");
        modalDescription.innerHTML = poster.desc || "";

        creatorLink.textContent = poster.by ? `@${poster.by}` : "-";
        creatorLink.href = poster.url || "#";

        // バリエーション（同じセットグループ、または同じIDシリーズ＆同じタイトル）- サムネイルはwebp
        const variantList = document.querySelector("#variant-list");
        const variantSection = variantList ? variantList.parentElement : null;
        const id = getSeriesId(poster);
        const currentSetKey = getSetKey(poster);

        variantList.innerHTML = "";
        if (id || currentSetKey) {
            const variants = posters.filter(p => {
                if (currentSetKey && getSetKey(p) === currentSetKey) return true;
                const pId = getSeriesId(p);
                return id && pId === id && p.title === poster.title;
            });
            if (variants.length > 1) {
                if (variantSection) variantSection.style.display = "";
                variants.forEach(v => {
                    const img = document.createElement("img");
                    img.src = imageRoot + toWebp(v.file); // サムネイルはwebp
                    img.className = "variant-thumb";
                    img.onclick = () => openPoster(v);
                    variantList.appendChild(img);
                });
            } else if (variantSection) {
                variantSection.style.display = "none";
            }
        } else if (variantSection) {
            variantSection.style.display = "none";
        }

        // 作者の他の作品 - サムネイルはwebp
        const authorList = document.querySelector("#author-list");
        authorList.innerHTML = "";
        if (poster.by) {
            if (AUTHOR_PAGES.includes(poster.by)) {
                authorTitle.innerHTML = `<a href="${poster.by}.html" class="author-page-link">@${poster.by}の作品一覧</a>`;
            } else {
                authorTitle.textContent = `@${poster.by}の作品一覧`;
            }
        } else {
            authorTitle.textContent = "他の作品";
        }

        if (poster.by) {
            const sameAuthor = posters.filter(p => p.by === poster.by);
            const uniqueDesigns = [];
            const seenDesignKeys = new Set();

            sameAuthor.forEach(p => {
                const designKey = getDesignKey(p);
                if (!seenDesignKeys.has(designKey)) {
                    seenDesignKeys.add(designKey);
                    uniqueDesigns.push(p);
                }
            });

            const currentDesignKey = getDesignKey(poster);
            const filteredDesigns = uniqueDesigns.filter(p => getDesignKey(p) !== currentDesignKey);

            filteredDesigns.forEach(v => {
                const img = document.createElement("img");
                img.src = imageRoot + toWebp(v.file); // サムネイルはwebp
                img.className = "variant-thumb";
                img.onclick = () => openPoster(v);
                authorList.appendChild(img);
            });
        }

        rightsAgree.checked = false;
        updateRightsLockedState();
        shareStatus.textContent = "";
        modal.classList.add("is-open");
        closeButton.focus();

        // GA: Select Content
        if (typeof gtag === 'function') {
            gtag('event', 'select_content', {
                content_type: 'image',
                item_id: poster.file
            });
        }
    }

    function closePoster() {
        modal.classList.remove("is-open");
        modalImage.src = "";
        activePoster = null;
    }

    function updateRightsLockedState() {
        const isAllowed = rightsAgree.checked;
        modalDownload.disabled = !isAllowed;
        printButton.disabled = !isAllowed;
    }

    // 作家一覧モード用の見出しバー＆タグクラウド表示・更新
    function updateAuthorHeader() {
        let banner = document.getElementById("author-mode-banner");
        if (!activeAuthor) {
            if (banner) banner.style.display = "none";
            return;
        }
        if (!banner) {
            banner = document.createElement("div");
            banner.id = "author-mode-banner";
            banner.className = "author-mode-banner";
            wall.parentNode.insertBefore(banner, wall);
        }
        banner.style.display = "flex";

        const authorTags = (window.AUTHOR_TAGS && window.AUTHOR_TAGS[activeAuthor]) ? window.AUTHOR_TAGS[activeAuthor] : [];
        let tagsHtml = "";
        if (authorTags.length > 0) {
            const buttons = authorTags.map(tag => {
                const isActive = activeTag === tag ? " active" : "";
                return `<button type="button" class="nav-btn author-tag-btn${isActive}" data-tag="${tag}">${tag}</button>`;
            }).join("");
            tagsHtml = `<div class="author-tags-wrap">${buttons}</div>`;
        }

        banner.innerHTML = `
            <div class="author-mode-left">
                <span class="author-mode-title">@${activeAuthor} の作品一覧</span>
                ${tagsHtml}
            </div>
            <a href="index.html" class="author-mode-back">← すべての作品に戻る</a>
        `;

        banner.querySelectorAll(".author-tag-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                const clickedTag = btn.getAttribute("data-tag");
                activeTag = (activeTag === clickedTag) ? null : clickedTag;
                resetWall();
            });
        });
    }

    function posterMatches(poster) {
        const query = search.value.trim().toLowerCase();
        const categoryValue = category.value;
        const haystack = `${poster.title || ''} ${poster.cat || ''} ${(poster.tags || []).join(" ")} ${poster.file || ''} ${poster.by || ''}`.toLowerCase();

        // 作家一覧モード時は、その作家の作品のみ対象
        if (activeAuthor && poster.by !== activeAuthor) {
            return false;
        }

        // タグクラウド選択時は、tags または cat にそのタグが含まれるか判定
        if (activeTag) {
            const posterTags = poster.tags || [];
            if (!posterTags.includes(activeTag) && poster.cat !== activeTag) {
                return false;
            }
        }

        // 通常ウォール表示時（検索・色・カテゴリ絞り込みなし＆作家一覧モードでない時）
        const isFiltering = !!query || !!activeColor || categoryValue !== "all" || !!activeAuthor;
        if (!isFiltering) {
            if (poster.wall === "0" || poster.wall === 0) return false;
            if (authorsWithWallFlag.has(poster.by) && poster.wall !== "1" && poster.wall !== 1) {
                return false;
            }
        }

        let colorMatch = true;
        if (activeColor) {
            if (!poster.color) {
                colorMatch = false;
            } else {
                const colors = poster.color.split('|').map(c => c.trim());
                colorMatch = colors.includes(activeColor);
            }
        }

        return colorMatch && (!query || haystack.includes(query)) && (categoryValue === "all" || poster.cat === categoryValue);
    }

    // サムネイルはwebpを使用
    function createPin(poster) {
        const button = document.createElement("button");
        button.className = "pin";
        button.type = "button";
        button.setAttribute("aria-label", `${poster.title || ''}を開く`);
        button.innerHTML = `<img src="${imageRoot + toWebp(poster.file)}" alt="${poster.title || ''}" loading="lazy">`;
        button.addEventListener("click", () => openPoster(poster));
        return button;
    }

    function createSetPin(main, subs) {
        const button = createPin(main);
        if (subs.length > 0) {
            const subWrap = document.createElement("div");
            subWrap.className = "pin-subs";
            subs.forEach(sub => {
                const img = document.createElement("img");
                img.src = imageRoot + toWebp(sub.file); // サムネイルはwebp
                img.alt = sub.title || '';
                img.className = "pin-sub";
                img.loading = "lazy";
                img.addEventListener("click", (e) => {
                    e.stopPropagation();
                    openPoster(sub);
                });
                subWrap.appendChild(img);
            });
            button.appendChild(subWrap);
        }
        return button;
    }

    // 列数の算出（books.cssのcolumn-count切り替えと同じブレークポイント）
    function getColumnCount() {
        const width = window.innerWidth;
        if (width <= 768) return 3;
        if (width <= 992) return 4;
        if (width <= 1200) return 5;
        return 6;
    }

    function renderWall() {
        const colsCount = getColumnCount();
        wall.innerHTML = "";

        const columns = [];
        for (let i = 0; i < colsCount; i++) {
            const col = document.createElement("div");
            col.className = "wall-column";
            wall.appendChild(col);
            columns.push(col);
        }

        const renderedSets = new Set();
        const itemsToRender = [];
        const isSearching = !!(search && search.value.trim()) || !!activeColor;

        filteredPosters.forEach((poster) => {
            const setKey = !isSearching ? getSetKey(poster) : null;
            if (setKey) {
                if (renderedSets.has(setKey)) return;
                renderedSets.add(setKey);

                // スプレッドシート順（posters配列順）を維持し、* 付きを優先して親に選ぶ
                const members = posters.filter(p => getSetKey(p) === setKey);
                const main = members.find(p => parseSetInfo(p.set)?.isMain) || members[0];
                const subs = members.filter(p => p !== main);
                itemsToRender.push({ type: 'set', main, subs });
            } else {
                itemsToRender.push({ type: 'single', poster });
            }
        });

        itemsToRender.forEach((item, index) => {
            const targetCol = columns[index % colsCount];
            if (item.type === 'set') {
                targetCol.appendChild(createSetPin(item.main, item.subs));
            } else {
                targetCol.appendChild(createPin(item.poster));
            }
        });
    }

    function resetWall() {
        updateAuthorHeader();
        const sortValue = sortSelect.value;

        // フィルタリング
        filteredPosters = posters.filter(posterMatches);

        // ソート
        if (sortValue === "random") {
            for (let i = filteredPosters.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [filteredPosters[i], filteredPosters[j]] = [filteredPosters[j], filteredPosters[i]];
            }
        } else if (sortValue === "popular") {
            // 人気順（wall="1" を優先しつつ、スプレッドシートの上から順＝記号の若い順）
            filteredPosters.sort((a, b) => {
                const aWall = (a.wall === "1" || a.wall === 1) ? 1 : 0;
                const bWall = (b.wall === "1" || b.wall === 1) ? 1 : 0;
                if (bWall !== aWall) return bWall - aWall;
                return 0;
            });
        } else {
            // 新着順（元の配列を逆順：数字が大きいIDが上）
            filteredPosters = [...posters.filter(posterMatches)].reverse();
        }

        wall.innerHTML = "";
        if (filteredPosters.length === 0) return;
        renderWall();
    }

    function setCategoryCounts() {
        const counts = posters.reduce((totals, poster) => {
            if (poster.cat) {
                totals[poster.cat] = (totals[poster.cat] || 0) + 1;
            }
            return totals;
        }, {});

        const cats = [...new Set(posters.map(p => p.cat))]
            .filter(c => c)
            .sort((a, b) => {
                const diff = (counts[b] || 0) - (counts[a] || 0);
                return diff !== 0 ? diff : a.localeCompare(b);
            });

        const currentVal = category.value;
        category.innerHTML = '<option value="all">すべて</option>';
        cats.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.textContent = c;
            category.appendChild(opt);
        });
        category.value = cats.includes(currentVal) ? currentVal : "all";

        [...category.options].forEach((option) => {
            const total = option.value === "all" ? posters.length : counts[option.value] || 0;
            const label = option.value === "all" ? "すべて" : option.value;
            option.textContent = `${label}(${total})`;
        });
    }

    // ダウンロード処理（フルサイズ PNG）
    async function downloadPoster() {
        if (!activePoster || modalDownload.disabled) return;
        const src = imageRoot + activePoster.file; // ダウンロードはPNG
        try {
            const response = await fetch(src);
            const blob = await response.blob();
            const objectUrl = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = objectUrl;
            link.download = activePoster.file;
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        } catch {
            const link = document.createElement("a");
            link.href = src;
            link.target = "_blank";
            link.rel = "noopener";
            document.body.append(link);
            link.click();
            link.remove();
        }

        if (typeof gtag === 'function') {
            gtag('event', 'file_download', {
                file_name: activePoster.file,
                file_extension: 'png'
            });
        }
    }

    function sharePoster(service) {
        if (!activePoster) return;

        const fileNameBase = activePoster.file.replace(/\.[^/.]+$/, "");
        const shareUrl = `https://protesthub.jp/design/${fileNameBase}.html`;
        const shareText = `${activePoster.title} / Protest Hub\n${shareUrl}`;

        if (service === "x") {
            window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`, "_blank", "noopener");
            shareStatus.textContent = "Xの投稿画面を開きました。";
            return;
        }

        if (service === "facebook") {
            window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, "_blank", "noopener");
            shareStatus.textContent = "Facebookの共有画面を開きました。";
            return;
        }

        const imageUrl = `https://protesthub.jp/design/images/${activePoster.file}`;
        navigator.clipboard.writeText(imageUrl)
            .then(() => {
                shareStatus.textContent = "Instagram用に画像リンクをコピーしました。";
            })
            .catch(() => {
                shareStatus.textContent = "Instagramを開きました。画像リンクはコピーできませんでした。";
            });

        if (typeof gtag === 'function') {
            gtag('event', 'share', {
                method: service,
                content_type: 'image',
                item_id: activePoster.file
            });
        }
    }

    function init() {
        // 作家ページ表示時はプルダウンに「人気順」を追加し、初期選択にする
        if (activeAuthor && sortSelect) {
            if (!sortSelect.querySelector('option[value="popular"]')) {
                const popOpt = document.createElement('option');
                popOpt.value = 'popular';
                popOpt.textContent = '人気順';
                sortSelect.insertBefore(popOpt, sortSelect.firstChild);
            }
            sortSelect.value = 'popular';
        }

        setCategoryCounts();
        resetWall();

        // URLパラメータによる動的OGP & 自動オープン
        (function () {
            const params = new URLSearchParams(window.location.search);
            const p = params.get('p');
            if (p) {
                const poster = posters.find(item => item.file === p);
                if (poster) {
                    // OGPメタタグ書き換え（クローラー向け）
                    const shareUrl = `https://protesthub.jp/design/index.html?p=${poster.file}`;
                    const shareTitle = `${poster.title} / Protest Hub Design`;
                    const shareDesc = poster.desc || "プロテストハブで公開中のデザインです。";
                    const shareImg = `https://protesthub.jp/design/images/${poster.file}`;

                    document.getElementById('og-title').setAttribute('content', shareTitle);
                    document.getElementById('tw-title').setAttribute('content', shareTitle);
                    document.getElementById('og-description').setAttribute('content', shareDesc);
                    document.getElementById('tw-description').setAttribute('content', shareDesc);
                    document.getElementById('og-image').setAttribute('content', shareImg);
                    document.getElementById('tw-image').setAttribute('content', shareImg);
                    document.getElementById('og-url').setAttribute('content', shareUrl);

                    openPoster(poster);
                }
            }
        })();
    }

    init();

    search.addEventListener("input", resetWall);
    category.addEventListener("change", resetWall);
    sortSelect.addEventListener("change", resetWall);

    let lastWidth = window.innerWidth;
    let resizeTimer;
    window.addEventListener("resize", () => {
        if (window.innerWidth === lastWidth) return;
        lastWidth = window.innerWidth;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            renderWall();
        }, 200);
    });
    closeButton.addEventListener("click", closePoster);
    rightsAgree.addEventListener("change", updateRightsLockedState);
    modalDownload.addEventListener("click", downloadPoster);
    shareXButton.addEventListener("click", () => sharePoster("x"));
    shareFacebookButton.addEventListener("click", () => sharePoster("facebook"));
    shareInstagramButton.addEventListener("click", () => sharePoster("instagram"));

    creatorLink.addEventListener("click", () => {
        if (!activePoster) return;
        if (typeof gtag === 'function') {
            gtag('event', 'click_creator_link', {
                item_id: activePoster.file,
                creator: activePoster.by,
                url: creatorLink.href
            });
        }
    });

    printButton.addEventListener("click", () => {
        if (!modalImage.complete) return;

        const isLandscape = modalImage.naturalWidth > modalImage.naturalHeight;
        document.body.classList.add("is-printing");
        closeButton.style.setProperty("display", "none", "important");

        let styleElement = null;
        if (isLandscape) {
            styleElement = document.createElement("style");
            styleElement.textContent = "@media print { @page { size: landscape !important; } }";
            document.head.appendChild(styleElement);
        }

        window.print();

        if (typeof gtag === 'function') {
            gtag('event', 'print_content', {
                item_id: activePoster.file
            });
        }

        setTimeout(() => {
            document.body.classList.remove("is-printing");
            closeButton.style.removeProperty("display");
            if (styleElement) {
                styleElement.remove();
            }
        }, 400);
    });

    modal.addEventListener("click", (event) => {
        if (event.target === modal) closePoster();
    });
    window.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && modal.classList.contains("is-open")) closePoster();
    });
});
