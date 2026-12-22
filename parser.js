// Парсер страницы: собирает структуру данных из DOM

/** Триммирует строку (защита от undefined). */
function clean(value) {
    return (value || '').trim();
}

/** Код валюты по символу. */
function currencyCode(symbol) {
    if (symbol === '$') return 'USD';
    if (symbol === '€') return 'EUR';
    return 'RUB'; // ₽
}

/** Мета-информация страницы. */
function parseMeta() {
    const title = clean(document.querySelector('title').textContent).split('—')[0].trim();

    const keywords = clean(document.querySelector('meta[name="keywords"]').content)
        .split(',').map((word) => word.trim());

    const cutTitle = (value) => value.split('—')[0].trim();
    const opengraph = {};
    document.querySelectorAll('meta[property^="og:"]').forEach((meta) => {
        const key = meta.getAttribute('property').replace('og:', '');
        // Канон режет og:title по «—» так же, как и заголовок страницы.
        opengraph[key] = key === 'title' ? cutTitle(clean(meta.content)) : clean(meta.content);
    });

    return {
        title,
        description: clean(document.querySelector('meta[name="description"]').content),
        keywords,
        language: document.documentElement.lang,
        opengraph,
    };
}

/** Карточка товара. */
function parseProduct() {
    const productSection = document.querySelector('.product');

    // Канон берёт все миниатюры подряд (первая — выбранная по умолчанию, её data-src = полное фото).
    const images = [...document.querySelectorAll('.preview nav img')].map((img) => ({
        preview: img.getAttribute('src') || '',
        full: img.dataset.src || '',
        alt: img.getAttribute('alt') || '',
    }));

    // Теги по цветам.
    const tags = { category: [], discount: [], label: [] };
    document.querySelectorAll('.product .tags span').forEach((span) => {
        if (span.classList.contains('green')) tags.category.push(clean(span.textContent));
        else if (span.classList.contains('red')) tags.discount.push(clean(span.textContent));
        else if (span.classList.contains('blue')) tags.label.push(clean(span.textContent));
    });

    // Цены: крупная цифра до <span> и зачёркнутая внутри <span>.
    const priceNode = document.querySelector('.product .price').cloneNode(true);
    const oldSpan = priceNode.querySelector('span');
    const oldPrice = Number(clean(oldSpan.textContent).replace(/[^\d.]/g, ''));
    oldSpan.remove();
    const priceText = clean(priceNode.textContent);
    const price = Number(priceText.replace(/[^\d.]/g, ''));
    const symbol = priceText.replace(/[\d.\s]/g, '');
    const discount = oldPrice - price;
    const discountPercent = oldPrice ? ((discount / oldPrice) * 100).toFixed(2) + '%' : '0%';

    // Свойства: key1=value1 ...
    const properties = {};
    document.querySelectorAll('.product .properties li').forEach((li) => {
        const spans = li.querySelectorAll('span');
        properties[clean(spans[0].textContent)] = clean(spans[1].textContent);
    });

    // Полное описание: короткое + скрытое, без атрибутов у тегов.
    const descriptionBox = document.querySelector('.product .description').cloneNode(true);
    descriptionBox.querySelectorAll('*').forEach((el) => {
        [...el.attributes].forEach((attr) => el.removeAttribute(attr.name));
    });

    return {
        id: productSection.dataset.id,
        name: clean(document.querySelector('.product h1.title').textContent),
        isLiked: document.querySelector('.product .like').classList.contains('active'),
        tags,
        price,
        oldPrice,
        discount,
        discountPercent,
        currency: currencyCode(symbol),
        properties,
        description: descriptionBox.innerHTML.trim(),
        images,
    };
}

/** Карточки дополнительных товаров. */
function parseSuggested() {
    return [...document.querySelectorAll('.suggested .items article')].map((article) => {
        const priceText = clean(article.querySelector('b').textContent);
        return {
            name: clean(article.querySelector('h3').textContent),
            description: clean(article.querySelector('p').textContent),
            image: article.querySelector('img').getAttribute('src'),
            price: priceText.replace(/[^\d.]/g, ''), // строка, как в эталоне
            currency: currencyCode(priceText.replace(/[\d.\s]/g, '')),
        };
    });
}

/** Отзывы о товаре. */
function parseReviews() {
    return [...document.querySelectorAll('.reviews .items article')].map((article) => {
        const rating = article.querySelectorAll('.rating .filled').length;
        const author = article.querySelector('.author');
        const dateParts = clean(author.querySelector('i').textContent).split('/');

        return {
            rating,
            author: {
                avatar: author.querySelector('img').getAttribute('src'),
                name: clean(author.querySelector('span').textContent),
            },
            title: clean(article.querySelector('.title').textContent),
            description: clean(article.querySelector('p').textContent),
            date: `${dateParts[0]}.${dateParts[1]}.${dateParts[2]}`, // DD.MM.YYYY
        };
    });
}

function parsePage() {
    return {
        meta: parseMeta(),
        product: parseProduct(),
        suggested: parseSuggested(),
        reviews: parseReviews(),
    };
}

window.parsePage = parsePage;
