(() => {
const module0 = (() => { // site/dom.js
const $ = (selector, el = document) => el.querySelector(selector);
const $$ = (selector, el = document) => [...el.querySelectorAll(selector)];
return {$, $$};
})();
const module1 = (() => { // site/ufuzzy.js
// Vendored from @leeoniya/ufuzzy 1.0.19 (npm, MIT licence, notice below), unchanged except the last line:
// a default export, which the bundler in builder/bundle.py can read.
/**
* Copyright (c) 2025, Leon Sorokin
* All rights reserved. (MIT Licensed)
*
* uFuzzy.js (μFuzzy)
* A tiny, efficient fuzzy matcher that doesn't suck
* https://github.com/leeoniya/uFuzzy (v1.0.19)
*/

const cmp = (a, b) => a > b ? 1 : a < b ? -1 : 0;

const inf = Infinity;

// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions#escaping
const escapeRegExp = str => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// meh, magic tmp placeholder, must be tolerant to toLocaleLowerCase(), interSplit, and intraSplit
const EXACT_HERE = 'eexxaacctt';

const PUNCT_RE = /\p{P}/gu;

const LATIN_UPPER = 'A-Z';
const LATIN_LOWER = 'a-z';

const COLLATE_ARGS = ['en', { numeric: true, sensitivity: 'base' }];

const swapAlpha = (str, upper, lower) => str.replace(LATIN_UPPER, upper).replace(LATIN_LOWER, lower);

const OPTS = {
	// whether regexps use a /u unicode flag
	unicode: false,

	alpha: null,

	// term segmentation & punct/whitespace merging
	interSplit: "[^A-Za-z\\d']+",
	intraSplit: "[a-z][A-Z]",

	// inter bounds that will be used to increase lft2/rgt2 info counters
	interBound: "[^A-Za-z\\d]",
	// intra bounds that will be used to increase lft1/rgt1 info counters
	intraBound: "[A-Za-z]\\d|\\d[A-Za-z]|[a-z][A-Z]",

	// inter-bounds mode
	// 2 = strict (will only match 'man' on whitepace and punct boundaries: Mega Man, Mega_Man, mega.man)
	// 1 = loose  (plus allowance for alpha-num and case-change boundaries: MegaMan, 0007man)
	// 0 = any    (will match 'man' as any substring: megamaniac)
	interLft: 0,
	interRgt: 0,

	// allowance between terms
	interChars: '.',
	interIns: inf,

	// allowance between chars in terms
	intraChars: "[a-z\\d']", // internally case-insensitive
	intraIns: null,

	intraContr: "'[a-z]{1,2}\\b",

	// multi-insert or single-error mode
	intraMode: 0,

	// single-error bounds for errors within terms, default requires exact first char
	intraSlice: [1, inf],

	// single-error tolerance toggles
	intraSub: null,
	intraTrn: null,
	intraDel: null,

	// can post-filter matches that are too far apart in distance or length
	// (since intraIns is between each char, it can accum to nonsense matches)
	intraFilt: (term, match, index) => true, // should this also accept WIP info?

	toUpper: str => str.toLocaleUpperCase(),
	toLower: str => str.toLocaleLowerCase(),
	compare: null,

	// final sorting fn
	sort: (info, haystack, needle, compare = cmp) => {
		let {
			idx,
			chars,
			terms,
			interLft2,
			interLft1,
		//	interRgt2,
		//	interRgt1,
			start,
			intraIns,
			interIns,
			cases,
		} = info;

		return idx.map((v, i) => i).sort((ia, ib) => (
			// most contig chars matched
			chars[ib] - chars[ia] ||
			// least char intra-fuzz (most contiguous)
			intraIns[ia] - intraIns[ib] ||
			// most prefix bounds, boosted by full term matches
			(
				(terms[ib] + interLft2[ib] + 0.5 * interLft1[ib]) -
				(terms[ia] + interLft2[ia] + 0.5 * interLft1[ia])
			) ||
			// highest density of match (least span)
		//	span[ia] - span[ib] ||
			// highest density of match (least term inter-fuzz)
			interIns[ia] - interIns[ib] ||
			// earliest start of match
			start[ia] - start[ib] ||
			// case match
			cases[ib] - cases[ia] ||
			// alphabetic
			compare(haystack[idx[ia]], haystack[idx[ib]])
		));
	},
};

const lazyRepeat = (chars, limit) => (
	limit == 0   ? ''           :
	limit == 1   ? chars + '??' :
	limit == inf ? chars + '*?' :
	               chars + `{0,${limit}}?`
);

const mode2Tpl = '(?:\\b|_)';

function uFuzzy(opts) {
	opts = Object.assign({}, OPTS, opts);

	let {
		unicode,
		interLft,
		interRgt,
		intraMode,
		intraSlice,
		intraIns,
		intraSub,
		intraTrn,
		intraDel,
		intraContr,
		intraSplit: _intraSplit,
		interSplit: _interSplit,
		intraBound: _intraBound,
		interBound: _interBound,
		intraChars,
		toUpper,
		toLower,
		compare,
	} = opts;

	intraIns ??= intraMode;
	intraSub ??= intraMode;
	intraTrn ??= intraMode;
	intraDel ??= intraMode;

	compare ??= typeof Intl == "undefined" ? cmp : new Intl.Collator(...COLLATE_ARGS).compare;

	let alpha = opts.letters ?? opts.alpha;

	if (alpha != null) {
		let upper = toUpper(alpha);
		let lower = toLower(alpha);

		_interSplit = swapAlpha(_interSplit, upper, lower);
		_intraSplit = swapAlpha(_intraSplit, upper, lower);
		_interBound = swapAlpha(_interBound, upper, lower);
		_intraBound = swapAlpha(_intraBound, upper, lower);
		intraChars = swapAlpha(intraChars, upper, lower);
		intraContr = swapAlpha(intraContr, upper, lower);
	}

	let uFlag = unicode ? 'u' : '';

	const quotedAny = '".+?"';
	const EXACTS_RE = new RegExp(quotedAny, 'gi' + uFlag);
	const NEGS_RE = new RegExp(`(?:\\s+|^)-(?:${intraChars}+|${quotedAny})`, 'gi' + uFlag);

	let { intraRules } = opts;

	if (intraRules == null) {
		intraRules = p => {
			// default is exact term matches only
			let _intraSlice = OPTS.intraSlice, // requires first char
				_intraIns = 0,
				_intraSub = 0,
				_intraTrn = 0,
				_intraDel = 0;

			// only-digits strings should match exactly, else special rules for short strings
			if (/[^\d]/.test(p)) {
				let plen = p.length;

				// prevent junk matches by requiring stricter rules for short terms
				if (plen <= 4) {
					if (plen >= 3) {
						// one swap in non-first char when 3-4 chars
						_intraTrn = Math.min(intraTrn, 1);

						// or one insertion when 4 chars
						if (plen == 4)
							_intraIns = Math.min(intraIns, 1);
					}
					// else exact match when 1-2 chars
				}
				// use supplied opts
				else {
					_intraSlice = intraSlice;
					_intraIns = intraIns,
					_intraSub = intraSub,
					_intraTrn = intraTrn,
					_intraDel = intraDel;
				}
			}

			return {
				intraSlice: _intraSlice,
				intraIns: _intraIns,
				intraSub: _intraSub,
				intraTrn: _intraTrn,
				intraDel: _intraDel,
			};
		};
	}

	let withIntraSplit = !!_intraSplit;

	let intraSplit = new RegExp(_intraSplit, 'g' + uFlag);
	let interSplit = new RegExp(_interSplit, 'g' + uFlag);

	let trimRe = new RegExp('^' + _interSplit + '|' + _interSplit + '$', 'g' + uFlag);
	let contrsRe = new RegExp(intraContr, 'gi' + uFlag);

	const split = (needle, keepCase = false) => {
		let exacts = [];

		needle = needle.replace(EXACTS_RE, m => {
			exacts.push(m);
			return EXACT_HERE;
		});

		needle = needle.replace(trimRe, '');

		if (!keepCase)
			needle = toLower(needle);

		if (withIntraSplit)
			needle = needle.replace(intraSplit, m => m[0] + ' ' + m[1]);

		let j = 0;
		return needle.split(interSplit).filter(t => t != '').map(v => v === EXACT_HERE ? exacts[j++] : v);
	};

	const NUM_OR_ALPHA_RE = /[^\d]+|\d+/g;

	const prepQuery = (needle, capt = 0, interOR = false) => {
		// split on punct, whitespace, num-alpha, and upper-lower boundaries
		let parts = split(needle);

		if (parts.length == 0)
			return [];

		// split out any detected contractions for each term that become required suffixes
		let contrs = Array(parts.length).fill('');
		parts = parts.map((p, pi) => p.replace(contrsRe, m => {
			contrs[pi] = m;
			return '';
		}));

		// array of regexp tpls for each term
		let reTpl;

		// allows single mutations within each term
		if (intraMode == 1) {
			reTpl = parts.map((p, pi) => {
				if (p[0] === '"')
					return escapeRegExp(p.slice(1, -1));

				let reTpl = '';

				// split into numeric and alpha parts, so numbers are only matched as following punct or alpha boundaries, without swaps or insertions
				for (let m of p.matchAll(NUM_OR_ALPHA_RE)) {
					let p = m[0];

					let {
						intraSlice,
						intraIns,
						intraSub,
						intraTrn,
						intraDel,
					} = intraRules(p);

					if (intraIns + intraSub + intraTrn + intraDel == 0)
						reTpl += p + contrs[pi];
					else {
						let [lftIdx, rgtIdx] = intraSlice;
						let lftChar = p.slice(0, lftIdx); // prefix
						let rgtChar = p.slice(rgtIdx);    // suffix

						let chars = p.slice(lftIdx, rgtIdx);

						// neg lookahead to prefer matching 'Test' instead of 'tTest' in ManifestTest or fittest
						// but skip when search term contains leading repetition (aardvark, aaa)
						if (intraIns == 1 && lftChar.length == 1 && lftChar != chars[0])
							lftChar += '(?!' + lftChar + ')';

						let numChars = chars.length;

						let variants = [p];

						// variants with single char substitutions
						if (intraSub) {
							for (let i = 0; i < numChars; i++)
								variants.push(lftChar + chars.slice(0, i) + intraChars + chars.slice(i + 1) + rgtChar);
						}

						// variants with single transpositions
						if (intraTrn) {
							for (let i = 0; i < numChars - 1; i++) {
								if (chars[i] != chars[i+1])
									variants.push(lftChar + chars.slice(0, i) + chars[i+1] + chars[i] + chars.slice(i + 2) + rgtChar);
							}
						}

						// variants with single char omissions
						if (intraDel) {
							for (let i = 0; i < numChars; i++)
								variants.push(lftChar + chars.slice(0, i + 1) + '?' + chars.slice(i + 1) + rgtChar);
						}

						// variants with single char insertions
						if (intraIns) {
							let intraInsTpl = lazyRepeat(intraChars, 1);

							for (let i = 0; i < numChars; i++)
								variants.push(lftChar + chars.slice(0, i) + intraInsTpl + chars.slice(i) + rgtChar);
						}

						reTpl += '(?:' + variants.join('|') + ')' + contrs[pi];
					}
				}

			//	console.log(reTpl);

				return reTpl;
			});
		}
		else {
			let intraInsTpl = lazyRepeat(intraChars, intraIns);

			// capture at char level
			if (capt == 2 && intraIns > 0) {
				// sadly, we also have to capture the inter-term junk via parenth-wrapping .*?
				// to accum other capture groups' indices for \b boosting during scoring
				intraInsTpl = ')(' + intraInsTpl + ')(';
			}

			reTpl = parts.map((p, pi) => p[0] === '"' ? escapeRegExp(p.slice(1, -1)) :  p.split('').map((c, i, chars) => {
				// neg lookahead to prefer matching 'Test' instead of 'tTest' in ManifestTest or fittest
				// but skip when search term contains leading repetition (aardvark, aaa)
				if (intraIns == 1 && i == 0 && chars.length > 1 && c != chars[i+1])
					c += '(?!' + c + ')';

				return c;
			}).join(intraInsTpl) + contrs[pi]);
		}

	//	console.log(reTpl);

		// this only helps to reduce initial matches early when they can be detected
		// TODO: might want a mode 3 that excludes _
		let preTpl = interLft == 2 ? mode2Tpl : '';
		let sufTpl = interRgt == 2 ? mode2Tpl : '';

		let interCharsTpl = sufTpl + lazyRepeat(opts.interChars, opts.interIns) + preTpl;

		// capture at word level
		if (capt > 0) {
			if (interOR) {
				// this is basically for doing .matchAll() occurence counting and highlighting without needing permuted ooo needles
				reTpl = preTpl + '(' + reTpl.join(')' + sufTpl + '|' + preTpl + '(') + ')' + sufTpl;
			}
			else {
				// sadly, we also have to capture the inter-term junk via parenth-wrapping .*?
				// to accum other capture groups' indices for \b boosting during scoring
				reTpl = '(' + reTpl.join(')(' + interCharsTpl + ')(') + ')';
				reTpl = '(.??' + preTpl + ')' + reTpl + '(' + sufTpl + '.*)'; // nit: trailing capture here assumes interIns = Inf
			}
		}
		else {
			reTpl = reTpl.join(interCharsTpl);
			reTpl = preTpl + reTpl + sufTpl;
		}

	//	console.log(reTpl);

		return [new RegExp(reTpl, 'i' + uFlag), parts, contrs];
	};

	const filter = (haystack, needle, idxs) => {

		let [query] = prepQuery(needle);

		if (query == null)
			return null;

		let out = [];

		if (idxs != null) {
			for (let i = 0; i < idxs.length; i++) {
				let idx = idxs[i];
				query.test(haystack[idx]) && out.push(idx);
			}
		}
		else {
			for (let i = 0; i < haystack.length; i++)
				query.test(haystack[i]) && out.push(i);
		}

		return out;
	};

	let withIntraBound = !!_intraBound;

	let interBound = new RegExp(_interBound, uFlag);
	let intraBound = new RegExp(_intraBound, uFlag);

	const info = (idxs, haystack, needle) => {

		let [query, parts, contrs] = prepQuery(needle, 1);
		let partsCased = split(needle, true);
		let [queryR] = prepQuery(needle, 2);
		let partsLen = parts.length;

		let _terms      = Array(partsLen);
		let _termsCased = Array(partsLen);

		for (let j = 0; j < partsLen; j++) {
			let part      = parts[j];
			let partCased = partsCased[j];

			let term      = part[0]      == '"' ? part.slice(1, -1)      : part      + contrs[j];
			let termCased = partCased[0] == '"' ? partCased.slice(1, -1) : partCased + contrs[j];

			_terms[j]      = term;
			_termsCased[j] = termCased;
		}

		let len = idxs.length;

		let field = Array(len).fill(0);

		let info = {
			// idx in haystack
			idx: Array(len),

			// start of match
			start: field.slice(),
			// length of match
		//	span: field.slice(),

			// contiguous chars matched
			chars: field.slice(),

			// case matched in term (via term.includes(match))
			cases: field.slice(),

			// contiguous (no fuzz) and bounded terms (intra=0, lft2/1, rgt2/1)
			// excludes terms that are contiguous but have < 2 bounds (substrings)
			terms: field.slice(),

			// cumulative length of unmatched chars (fuzz) within span
			interIns: field.slice(), // between terms
			intraIns: field.slice(), // within terms

			// interLft/interRgt counters
			interLft2: field.slice(),
			interRgt2: field.slice(),
			interLft1: field.slice(),
			interRgt1: field.slice(),

			ranges: Array(len),
		};

		// might discard idxs based on bounds checks
		let mayDiscard = interLft == 1 || interRgt == 1;

		let ii = 0;

		for (let i = 0; i < idxs.length; i++) {
			let mhstr = haystack[idxs[i]];

			// the matched parts are [full, junk, term, junk, term, junk]
			let m = mhstr.match(query);

			// leading junk
			let start = m.index + m[1].length;

			let idxAcc = start;
		//	let span = m[0].length;

			let disc = false;
			let lft2 = 0;
			let lft1 = 0;
			let rgt2 = 0;
			let rgt1 = 0;
			let chars = 0;
			let terms = 0;
			let cases = 0;
			let inter = 0;
			let intra = 0;

			let refine = [];

			for (let j = 0, k = 2; j < partsLen; j++, k+=2) {
				let group     = toLower(m[k]);
				let term      = _terms[j];
				let termCased = _termsCased[j];
				let termLen   = term.length;
				let groupLen  = group.length;
				let fullMatch = group == term;

				if (m[k] == termCased)
					cases++;

				// this won't handle the case when an exact match exists across the boundary of the current group and the next junk
				// e.g. blob,ob when searching for 'bob' but finding the earlier `blob` (with extra insertion)
				if (!fullMatch && m[k+1].length >= termLen) {
					// probe for exact match in inter junk (TODO: maybe even in this matched part?)
					let idxOf = toLower(m[k+1]).indexOf(term);

					if (idxOf > -1) {
						refine.push(idxAcc, groupLen, idxOf, termLen);
						idxAcc += refineMatch(m, k, idxOf, termLen);
						group = term;
						groupLen = termLen;
						fullMatch = true;

						if (j == 0)
							start = idxAcc;
					}
				}

				if (mayDiscard || fullMatch) {
					// does group's left and/or right land on \b
					let lftCharIdx = idxAcc - 1;
					let rgtCharIdx = idxAcc + groupLen;

					let isPre = false;
					let isSuf = false;

					// prefix info
					if (lftCharIdx == -1           || interBound.test(mhstr[lftCharIdx])) {
						fullMatch && lft2++;
						isPre = true;
					}
					else {
						if (interLft == 2) {
							disc = true;
							break;
						}

						if (withIntraBound && intraBound.test(mhstr[lftCharIdx] + mhstr[lftCharIdx + 1])) {
							fullMatch && lft1++;
							isPre = true;
						}
						else {
							if (interLft == 1) {
								// regexps are eager, so try to improve the match by probing forward inter junk for exact match at a boundary
								let junk = m[k+1];
								let junkIdx = idxAcc + groupLen;

								if (junk.length >= termLen) {
									let idxOf = 0;
									let found = false;
									let re = new RegExp(term, 'ig' + uFlag);

									let m2;
									while (m2 = re.exec(junk)) {
										idxOf = m2.index;

										let charIdx = junkIdx + idxOf;
										let lftCharIdx = charIdx - 1;

										if (lftCharIdx == -1 || interBound.test(mhstr[lftCharIdx])) {
											lft2++;
											found = true;
											break;
										}
										else if (intraBound.test(mhstr[lftCharIdx] + mhstr[charIdx])) {
											lft1++;
											found = true;
											break;
										}
									}

									if (found) {
										isPre = true;

										// identical to exact term refinement pass above
										refine.push(idxAcc, groupLen, idxOf, termLen);
										idxAcc += refineMatch(m, k, idxOf, termLen);
										group = term;
										groupLen = termLen;
										fullMatch = true;

										if (j == 0)
											start = idxAcc;
									}
								}

								if (!isPre) {
									disc = true;
									break;
								}
							}
						}
					}

					// suffix info
					if (rgtCharIdx == mhstr.length || interBound.test(mhstr[rgtCharIdx])) {
						fullMatch && rgt2++;
						isSuf = true;
					}
					else {
						if (interRgt == 2) {
							disc = true;
							break;
						}

						if (withIntraBound && intraBound.test(mhstr[rgtCharIdx - 1] + mhstr[rgtCharIdx])) {
							fullMatch && rgt1++;
							isSuf = true;
						}
						else {
							if (interRgt == 1) {
								disc = true;
								break;
							}
						}
					}

					if (fullMatch) {
						chars += termLen;

						if (isPre && isSuf)
							terms++;
					}
				}

				if (groupLen > termLen)
					intra += groupLen - termLen; // intraFuzz

				if (j > 0)
					inter += m[k-1].length; // interFuzz

				// TODO: group here is lowercased, which is okay for length cmp, but not more case-sensitive filts
				if (!opts.intraFilt(term, group, idxAcc)) {
					disc = true;
					break;
				}

				if (j < partsLen - 1)
					idxAcc += groupLen + m[k+1].length;
			}

			if (!disc) {
				info.idx[ii]       = idxs[i];
				info.interLft2[ii] = lft2;
				info.interLft1[ii] = lft1;
				info.interRgt2[ii] = rgt2;
				info.interRgt1[ii] = rgt1;
				info.chars[ii]     = chars;
				info.terms[ii]     = terms;
				info.cases[ii]     = cases;
				info.interIns[ii]  = inter;
				info.intraIns[ii]  = intra;

				info.start[ii] = start;
			//	info.span[ii] = span;

				// ranges
				let m = mhstr.match(queryR);

				let idxAcc = m.index + m[1].length;

				let refLen = refine.length;
				let ri = refLen > 0 ? 0 : Infinity;
				let lastRi = refLen - 4;

				for (let i = 2; i < m.length;) {
					let len = m[i].length;

					if (ri <= lastRi && refine[ri] == idxAcc) {
						let groupLen = refine[ri+1];
						let idxOf    = refine[ri+2];
						let termLen  = refine[ri+3];

						// advance to end of original (full) group match that includes intra-junk
						let j = i;
						let v = '';
						for (let _len = 0; _len < groupLen; j++) {
							v += m[j];
							_len += m[j].length;
						}

						m.splice(i, j - i, v);

						idxAcc += refineMatch(m, i, idxOf, termLen);

						ri += 4;
					}
					else {
						idxAcc += len;
						i++;
					}
				}

				idxAcc = m.index + m[1].length;

				let ranges = info.ranges[ii] = [];
				let from = idxAcc;
				let to = idxAcc;

				for (let i = 2; i < m.length; i++) {
					let len = m[i].length;

					idxAcc += len;

					if (i % 2 == 0)
						to = idxAcc;
					else if (len > 0) {
						ranges.push(from, to);
						from = to = idxAcc;
					}
				}

				if (to > from)
					ranges.push(from, to);

				ii++;
			}
		}

		// trim arrays
		if (ii < idxs.length) {
			for (let k in info)
				info[k] = info[k].slice(0, ii);
		}

		return info;
	};

	const refineMatch = (m, k, idxInNext, termLen) => {
		// shift the current group into the prior junk
		let prepend = m[k] + m[k+1].slice(0, idxInNext);
		m[k-1] += prepend;
		m[k]    = m[k+1].slice(idxInNext, idxInNext + termLen);
		m[k+1]  = m[k+1].slice(idxInNext + termLen);
		return prepend.length;
	};

	const OOO_TERMS_LIMIT = 5;

	// returns [idxs, info, order]
	const _search = (haystack, needle, outOfOrder, infoThresh = 1e3, preFiltered) => {
		outOfOrder = !outOfOrder ? 0 : outOfOrder === true ? OOO_TERMS_LIMIT : outOfOrder;

		let needles = null;
		let matches = null;

		let negs = [];

		needle = needle.replace(NEGS_RE, m => {
			let neg = m.trim().slice(1);

			neg = neg[0] === '"' ? escapeRegExp(neg.slice(1,-1)) :  neg.replace(PUNCT_RE, '');

			if (neg != '')
				negs.push(neg);

			return '';
		});

		let terms = split(needle);

		let negsRe;

		if (negs.length > 0) {
			negsRe = new RegExp(negs.join('|'), 'i' + uFlag);

			if (terms.length == 0) {
				let idxs = [];

				for (let i = 0; i < haystack.length; i++) {
					if (!negsRe.test(haystack[i]))
						idxs.push(i);
				}

				return [idxs, null, null];
			}
		}
		else {
			// abort search (needle is empty after pre-processing, e.g. no alpha-numeric chars)
			if (terms.length == 0)
				return [null, null, null];
		}

	//	console.log(negs);
	//	console.log(needle);

		if (outOfOrder > 0) {
			// since uFuzzy is an AND-based search, we can iteratively pre-reduce the haystack by searching
			// for each term in isolation before running permutations on what's left.
			// this is a major perf win. e.g. searching "test man ger pp a" goes from 570ms -> 14ms
			let terms = split(needle);

			if (terms.length > 1) {
				// longest -> shortest
				let terms2 = terms.slice().sort((a, b) => b.length - a.length);

				for (let ti = 0; ti < terms2.length; ti++) {
					// no haystack item contained all terms
					if (preFiltered?.length == 0)
						return [[], null, null];

					preFiltered = filter(haystack, terms2[ti], preFiltered);
				}

				// avoid combinatorial explosion by limiting outOfOrder to 5 terms (120 max searches)
				// fall back to just filter() otherwise
				if (terms.length > outOfOrder)
					return [preFiltered, null, null];

				needles = permute(terms).map(perm => perm.join(' '));

				// filtered matches for each needle excluding same matches for prior needles
				matches = [];

				// keeps track of already-matched idxs to skip in follow-up permutations
				let matchedIdxs = new Set();

				for (let ni = 0; ni < needles.length; ni++) {
					if (matchedIdxs.size < preFiltered.length) {
						// filter further for this needle, exclude already-matched
						let preFiltered2 = preFiltered.filter(idx => !matchedIdxs.has(idx));

						let matched = filter(haystack, needles[ni], preFiltered2);

						for (let j = 0; j < matched.length; j++)
							matchedIdxs.add(matched[j]);

						matches.push(matched);
					}
					else
						matches.push([]);
				}
			}
		}

		// interOR
	//	console.log(prepQuery(needle, 1, null, true));

		// non-ooo or ooo w/single term
		if (needles == null) {
			needles = [needle];
			matches = [preFiltered?.length > 0 ? preFiltered : filter(haystack, needle)];
		}

		let retInfo = null;
		let retOrder = null;

		if (negs.length > 0)
			matches = matches.map(idxs => idxs.filter(idx => !negsRe.test(haystack[idx])));

		let matchCount = matches.reduce((acc, idxs) => acc + idxs.length, 0);

		// rank, sort, concat
		if (matchCount <= infoThresh) {
			retInfo = {};
			retOrder = [];

			for (let ni = 0; ni < matches.length; ni++) {
				let idxs = matches[ni];

				if (idxs == null || idxs.length == 0)
					continue;

				let needle = needles[ni];
				let _info = info(idxs, haystack, needle);
				let order = opts.sort(_info, haystack, needle, compare);

				// offset idxs for concat'ing infos
				if (ni > 0) {
					for (let i = 0; i < order.length; i++)
						order[i] += retOrder.length;
				}

				for (let k in _info)
					retInfo[k] = (retInfo[k] ?? []).concat(_info[k]);

				retOrder = retOrder.concat(order);
			}
		}

		return [
			[].concat(...matches),
			retInfo,
			retOrder,
		];
	};

	return {
		search: (...args) => {
			let out = _search(...args);
			return out;
		},
		split,
		filter,
		info,
		sort: opts.sort,
	};
}

const latinize = (() => {
	let accents = {
		A: 'ÁÀÃÂÄĄĂÅ',
		a: 'áàãâäąăå',
		E: 'ÉÈÊËĖĚ',
		e: 'éèêëęě',
		I: 'ÍÌÎÏĮİ',
		i: 'íìîïįı',
		O: 'ÓÒÔÕÖ',
		o: 'óòôõö',
		U: 'ÚÙÛÜŪŲŮŰ',
		u: 'úùûüūųůű',
		C: 'ÇČĆ',
		c: 'çčć',
		D: 'Ď',
		d: 'ď',
		G: 'Ğ',
		g: 'ğ',
		L: 'Ł',
		l: 'ł',
		N: 'ÑŃŇ',
		n: 'ñńň',
		S: 'ŠŚȘŞ',
		s: 'šśșş',
		T: 'ŢȚŤ',
		t: 'ţțť',
		Y: 'Ý',
		y: 'ý',
		Z: 'ŻŹŽ',
		z: 'żźž'
	};

	// str.normalize("NFD").replace(/\p{Diacritic}/gu, "")

	let accentsMap = {};
	let accentsTpl = '';

	for (let r in accents) {
		accents[r].split('').forEach(a => {
			accentsTpl += a;
			accentsMap[a] = r;
		});
	}

	let accentsRe = new RegExp(`[${accentsTpl}]`, 'g');
	let replacer = m => accentsMap[m];

	return strings => {
		if (typeof strings == 'string')
			return strings.replace(accentsRe, replacer);

		let out = Array(strings.length);
		for (let i = 0; i < strings.length; i++)
			out[i] = strings[i].replace(accentsRe, replacer);
		return out;
	};
})();

// https://stackoverflow.com/questions/9960908/permutations-in-javascript/37580979#37580979
function permute(arr) {
	arr = arr.slice();

	let length = arr.length,
		result = [arr.slice()],
		c = new Array(length).fill(0),
		i = 1, k, p;

	while (i < length) {
		if (c[i] < i) {
			k = i % 2 && c[i];
			p = arr[i];
			arr[i] = arr[k];
			arr[k] = p;
			++c[i];
			i = 1;
			result.push(arr.slice());
		} else {
			c[i] = 0;
			++i;
		}
	}

	return result;
}

const _mark = (part, matched) => matched ? `<mark>${part}</mark>` : part;
const _append = (acc, part) => acc + part;

function highlight(str, ranges, mark = _mark, accum = '', append = _append) {
	accum = append(accum, mark(str.substring(0, ranges[0]), false)) ?? accum;

	for (let i = 0; i < ranges.length; i+=2) {
		let fr = ranges[i];
		let to = ranges[i+1];

		accum = append(accum, mark(str.substring(fr, to), true)) ?? accum;

		if (i < ranges.length - 3)
			accum = append(accum, mark(str.substring(ranges[i+1], ranges[i+2]), false)) ?? accum;
	}

	accum = append(accum, mark(str.substring(ranges[ranges.length - 1]), false)) ?? accum;

	return accum;
}

uFuzzy.latinize = latinize;
uFuzzy.permute = arr => {
	let idxs = permute([...Array(arr.length).keys()]).sort((a,b) => {
		for (let i = 0; i < a.length; i++) {
			if (a[i] != b[i])
				return a[i] - b[i];
		}
		return 0;
	});

	return idxs.map(pi => pi.map(i => arr[i]));
};
uFuzzy.highlight = highlight;

const exported = uFuzzy;
return {default: exported};
})();
const module2 = (() => { // site/search.js
// The search box, and the two fields that take a level number.
// index.js, written by the build, defines INDEX ([title, slug, icon, kind, summary, other words]) and LEVELS (all numbers).
/* global INDEX, LEVELS */
const {$} = module0;
const uFuzzy = module1.default;

const MOST = 8;
// A word may have one letter wrong, missing, extra or swapped; the words may run together, as in "bountyhunt".
const fuzzy = new uFuzzy({intraMode: 1});
const finds = (text, query) => fuzzy.search([text, text.replace(/ /g, '')], query, true)[0]?.length > 0;

function initSearch() {
  for (const id of ['jump', 'stuck'])
    $('#' + id)?.addEventListener('submit', e => {
      e.preventDefault();
      openLevel($('input', e.target));
    });
  const input = $('#q'),
    hits = $('#hits');
  let links = [],
    chosen = 0;

  const mark = () => links.forEach((a, i) => a.setAttribute('aria-selected', i === chosen));
  const show = () => {
    const query = q => q.toLowerCase().trim().split(/\s+/).filter(Boolean),
      words = query(input.value);
    links = words.length ? find(input.value, words) : [];
    const near = words.length && !links.length ? closest(input.value) : [];
    if (near.length) links = near;
    chosen = 0;
    hits.replaceChildren(...(near.length ? [para('Did you mean...')] : []), ...links);
    if (words.length && !links.length)
      hits.append(para('Nothing found. Try the name of a piece, an event or a level number.'));
    hits.classList.toggle('on', words.length > 0);
    input.setAttribute('aria-expanded', words.length > 0);
    mark();
  };
  const move = by => {
    chosen = (chosen + by + links.length) % (links.length || 1);
    mark();
    links[chosen]?.scrollIntoView({block: 'nearest'});
  };

  input.addEventListener('input', show);
  input.addEventListener('focus', () => input.value && show());
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'Enter') links[chosen]?.click();
    else if (e.key === 'Escape') hits.classList.remove('on');
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.find')) hits.classList.remove('on');
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault();
      input.focus();
    }
  });
}

function openLevel(input) {
  const n = +input.value.replace(/\D/g, '');
  if (LEVELS.includes(n)) {
    location.href = `level-${n}.html`;
    return;
  }
  input.setCustomValidity(n ? `There is no page for level ${n} yet.` : 'Type the number of a level.');
  input.reportValidity();
  input.oninput = () => input.setCustomValidity('');
}

// Best matches first: the title starts with the first word, the title has all words, the other words do, any text does.
function find(text, words) {
  const rank = ([title, , , , summary, also]) => {
    if (!finds(`${title} ${also} ${summary}`, text)) return Infinity;
    return title.toLowerCase().startsWith(words[0]) ? 0 : finds(title, text) ? 1 : finds(also, text) ? 2 : 3;
  };
  const level = +(text.match(/\d+/)?.[0] ?? NaN);
  const entries = INDEX.map(e => [rank(e), e])
    .filter(([r]) => r < Infinity)
    .sort((a, b) => a[0] - b[0])
    .slice(0, MOST);
  return [
    ...(LEVELS.includes(level)
      ? [hit(`level-${level}.html`, 'img/cat-o.svg?v=66802439', `Level ${level}`, 'Board and solution')]
      : []),
    ...entries.map(([, [title, slug, icon, kind, summary]]) =>
      hit(`${slug}.html`, icon || 'img/cat-b.svg?v=bf8a6390', title, `${kind}. ${summary}`),
    ),
  ];
}

// For "Did you mean...": the titles a few letters off what was typed, when nothing matched.
function closest(text) {
  const typed = text.toLowerCase().replace(/\s+/g, ''),
    near = INDEX.map(e => [typos(typed, e[0].toLowerCase().replace(/\s+/g, '')), e])
      .filter(([d]) => d <= Math.max(1, Math.floor(typed.length / 3)))
      .sort((a, b) => a[0] - b[0])
      .slice(0, 3);
  return near.map(([, [title, slug, icon, kind, summary]]) =>
    hit(`${slug}.html`, icon || 'img/cat-b.svg?v=bf8a6390', title, `${kind}. ${summary}`),
  );
}

// The number of single-letter changes, missing, extra or swapped letters between two words.
function typos(a, b) {
  const d = Array.from({length: a.length + 1}, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

const para = textContent => Object.assign(document.createElement('p'), {textContent});

function hit(href, icon, title, detail) {
  const a = Object.assign(document.createElement('a'), {href, role: 'option'}),
    text = document.createElement('span');
  text.append(title, Object.assign(document.createElement('small'), {textContent: detail}));
  a.append(Object.assign(document.createElement('img'), {src: icon, alt: ''}), text);
  return a;
}
return {initSearch};
})();
const module3 = (() => { // site/menu.js
const {$} = module0;

// The menu is always open beside the page, and folded above it on narrow screens.
function initMenu() {
  const menu = $('.menu'),
    narrow = matchMedia('(max-width:1000px)'),
    fit = () => {
      menu.open = !narrow.matches;
    };
  fit();
  narrow.addEventListener('change', fit);
  // Shows the current entry in a long menu, but keeps the page itself at the top.
  $('nav [aria-current]')?.scrollIntoView({block: 'nearest'});
  if (!location.hash) scrollTo(0, 0);
}
return {initMenu};
})();
const module4 = (() => { // theme/sound.js
// The sounds of the boards, made from tones and noise to resemble the game's. None is a recording: those belong to ACTIONFIT.
// Pitches and times are measured in a recording of the game.
//
// To add a sound: describe it in SOUNDS, which is what the page "Sprites and sounds" lists, make it in MAKE, and call play().
const SOUNDS = {
  tap: ['Pick up a hole', 'A short, bright tap.'],
  drop: ['Let go of a hole', 'A softer, higher knock.'],
  chirp: ['A cat falls in, 1', 'A short, breathy meow.'],
  meow: ['A cat falls in, 2', 'The meow slides up, holds and falls.'],
  mew: ['A cat falls in, 3', 'A clear, long mew that slowly sinks.'],
  win: ['The board is clear', 'Four rising notes and a chord.'],
};
let ctx, out, noise;
// Storage can be blocked by the browser; the sound then stays on for this page only.
const kept = {
  get: () => {
    try {
      return localStorage.getItem('sound') !== 'off';
    } catch {
      return true;
    }
  },
  set: on => {
    try {
      localStorage.setItem('sound', on ? 'on' : 'off');
    } catch {}
  },
};
let on = globalThis.document ? kept.get() : false;
const sound = {
  get on() {
    return on;
  },
  set on(v) {
    on = v;
    kept.set(v);
    if (out) out.gain.value = v ? 0.4 : 0;
  },
};

function start() {
  if (!ctx) {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Context) return false;
    ctx = new Context();
    out = ctx.createGain();
    out.gain.value = 0.4;
    const limit = ctx.createDynamicsCompressor();
    out.connect(limit).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}
// Moves an audio parameter through [[seconds, value], ...] in straight lines.
const line = (param, at, points) => {
  param.setValueAtTime(points[0][1], at);
  for (const [t, v] of points) param.linearRampToValueAtTime(v, at + t);
};
function voice(at, long, gain, source, ...through) {
  const g = ctx.createGain();
  line(g.gain, at, gain);
  [source, ...through, g].reduce((a, b) => a.connect(b));
  g.connect(out);
  source.start(at);
  source.stop(at + long + 0.02);
}
const tone = (at, type, pitch) => {
  const o = ctx.createOscillator();
  o.type = type;
  line(o.frequency, at, pitch);
  return o;
};
const hiss = () => {
  const s = ctx.createBufferSource();
  s.buffer = noise;
  s.loop = true;
  return s;
};
const filter = (at, type, pitch, q) => {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  line(f.frequency, at, pitch);
  return f;
};
const knock = (at, long, loud, pitch) =>
  voice(
    at,
    long,
    [
      [0, loud],
      [long * 0.3, loud * 0.35],
      [long, 0],
    ],
    tone(at, 'sine', [
      [0, pitch * 1.06],
      [long, pitch],
    ]),
  );
// A meow: a buzz as the voice, filtered by two resonances that stand for the opening and closing mouth.
// `pitch` is the voice, `mouth` the resonance, `loud` the volume; `breath` adds noise and `clear` a pure tone.
function cat(at, long, pitch, mouth, loud, breath, clear) {
  voice(
    at,
    long,
    loud.map(([t, v]) => [t, v * clear]),
    tone(at, 'sine', pitch),
  );
  for (const [share, q, v] of [
    [1, 3.5, 1],
    [1.6, 5, 0.45],
  ])
    voice(
      at,
      long,
      loud.map(([t, x]) => [t, x * v * (1 - clear * 0.6)]),
      tone(at, 'sawtooth', pitch),
      filter(
        at,
        'bandpass',
        mouth.map(([t, f]) => [t, f * share]),
        q,
      ),
    );
  if (breath)
    voice(
      at,
      long,
      loud.map(([t, v]) => [t, v * breath]),
      hiss(),
      filter(at, 'bandpass', mouth, 1.2),
    );
}
const MAKE = {
  tap(at) {
    knock(at, 0.035, 0.5, 905);
    knock(at, 0.018, 0.28, 3190);
    voice(
      at,
      0.008,
      [
        [0, 0.25],
        [0.008, 0],
      ],
      hiss(),
    );
  },
  drop(at) {
    knock(at, 0.045, 0.32, 1590);
    voice(
      at,
      0.03,
      [
        [0, 0.3],
        [0.03, 0],
      ],
      hiss(),
      filter(at, 'bandpass', [[0, 1700]], 1),
    );
  },
  chirp(at) {
    cat(
      at,
      0.22,
      [
        [0, 500],
        [0.08, 572],
        [0.22, 440],
      ],
      [
        [0, 1500],
        [0.07, 2500],
        [0.22, 1100],
      ],
      [
        [0, 0],
        [0.05, 0.5],
        [0.11, 0.5],
        [0.22, 0],
      ],
      0.7,
      0.15,
    );
  },
  meow(at) {
    cat(
      at,
      0.72,
      [
        [0, 460],
        [0.16, 712],
        [0.46, 728],
        [0.58, 690],
        [0.72, 465],
      ],
      [
        [0, 1300],
        [0.2, 2900],
        [0.36, 2300],
        [0.72, 900],
      ],
      [
        [0, 0],
        [0.07, 0.3],
        [0.2, 0.6],
        [0.45, 0.5],
        [0.72, 0],
      ],
      0.12,
      0.3,
    );
  },
  mew(at) {
    cat(
      at,
      0.85,
      [
        [0, 775],
        [0.12, 900],
        [0.38, 815],
        [0.75, 805],
        [0.85, 710],
      ],
      [
        [0, 1200],
        [0.17, 2600],
        [0.36, 1500],
        [0.85, 900],
      ],
      [
        [0, 0],
        [0.06, 0.45],
        [0.3, 0.42],
        [0.42, 0.16],
        [0.85, 0],
      ],
      0.03,
      0.75,
    );
  },
  win(at) {
    [523, 698, 880, 1047].forEach((f, i) => {
      const t = at + i * 0.125;
      voice(
        t,
        0.5,
        [
          [0, 0],
          [0.004, 0.3],
          [0.12, 0.1],
          [0.5, 0],
        ],
        tone(t, 'triangle', [[0, f]]),
      );
      knock(t, 0.05, 0.1, f * 4);
    });
    for (const f of [349, 698, 880, 1047, 1397])
      voice(
        at + 0.5,
        1.1,
        [
          [0, 0],
          [0.01, 0.16],
          [0.3, 0.07],
          [1.1, 0],
        ],
        tone(at + 0.5, 'triangle', [[0, f]]),
      );
  },
};
const CATS = ['chirp', 'meow', 'mew'];
// Plays a sound after so many seconds. 'cat' is any of the three meows.
function play(name, after = 0) {
  if (!on || document.hidden || !start()) return;
  MAKE[name === 'cat' ? CATS[Math.floor(Math.random() * 3)] : name](ctx.currentTime + 0.005 + after);
}
return {SOUNDS, sound, play};
})();
const module5 = (() => { // site/sound-button.js
const {$, $$} = module0;
const {play, sound} = module4;

function initSound() {
  const button = $('#sound');
  const show = () => {
    button.setAttribute('aria-pressed', sound.on);
    button.title = sound.on ? 'Sound is on' : 'Sound is off';
  };
  const toggle = () => {
    sound.on = !sound.on;
    show();
  };
  button.addEventListener('click', () => {
    toggle();
    play('tap');
  });
  // The list of sounds. Who asks for a sound wants to hear it, so this also turns the sound on.
  for (const b of $$('[data-sound]'))
    b.addEventListener('click', () => {
      if (!sound.on) toggle();
      play(b.dataset.sound);
    });
  show();
}
return {initSound};
})();
const module6 = (() => { // board/constants.js
// Shared by the rules and the drawing.

// Colour letters used in all board data. A star after the letter ("r*") marks a starry cat or hole.
const NAMES = {
  w: 'white',
  k: 'black',
  n: 'dark blue',
  b: 'light blue',
  r: 'red',
  p: 'pink',
  u: 'purple',
  g: 'green',
  y: 'yellow',
  o: 'orange',
};

// Measured in screenshots of the game: [rim, outline, inside at the top, inside at the bottom].
const INK = {
  w: ['#f9fdff', '#577074', '#91b9c3', '#3d4e52'],
  k: ['#5c6862', '#242f28', '#304b32', '#141f16'],
  n: ['#5354b7', '#282a60', '#404187', '#1d1e44'],
  b: ['#50a5df', '#0c4278', '#1c5893', '#093058'],
  r: ['#f76e74', '#80131c', '#9d2832', '#3d070b'],
  p: ['#ff7ec7', '#771146', '#c1498f', '#5b0d36'],
  u: ['#d589f7', '#50186c', '#8b4bab', '#3c1250'],
  g: ['#bbeb13', '#2f5813', '#599106', '#25460f'],
  y: ['#ffe74a', '#8b5608', '#cf8b03', '#623c06'],
  o: ['#f59b3a', '#6a3210', '#af4703', '#481e05'],
  // Not a colour of cat: the mouse, and the cheese plate that only takes the mouse (level 1000). The outline is the
  // colour by which the reader tells the two.
  m: ['#ffffff', '#4d515a', '#eef0f2', '#c9ced4'],
  // The black mouse and its plate (level 2276).
  M: ['#6b6f78', '#1f2228', '#4a4e57', '#2a2d34'],
};
const isMouse = k => k === 'm' || k === 'M';
const inkOf = k => INK[k[0]];

// Side length of one cell in SVG units.
const CELL = 100;

// [row, column] step towards each side.
const SIDES = {up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1]};
const sideOf = (dr, dc) => Object.keys(SIDES).find(s => SIDES[s][0] === dr && SIDES[s][1] === dc);
return {NAMES, INK, isMouse, inkOf, CELL, SIDES, sideOf};
})();
const module7 = (() => { // board/boosters.js
// The boosters that change the board. The key is the name of the booster's page in content/boosters/.
//   aim               what the player is told to tap
//   use(game, r, c)   returns false if the cell is no target
// To add one: add it here, then set `tool: <key>` in the demo on its page.
const BOOSTERS = {
  balloon: {
    aim: 'Now tap the cat you want to take away.',
    use(game, r, c) {
      const cat = game.catAt(r, c);
      if (!cat) return false;
      cat.gone = true;
      const j = game.b.holes.findIndex(h => !h.gone && !h.sand && h.k === cat.k);
      if (j >= 0) game.took(j, cat);
      return true;
    },
  },
  churu: {
    aim: 'Now tap the hole you want to take away.',
    use(game, r, c) {
      const j = game.holeAt(r, c),
        h = game.b.holes[j];
      if (!h || h.sand) return false;
      for (const cat of game.b.cats)
        if (!cat.gone && cat.k === h.k && h.need > 0) {
          cat.gone = true;
          h.need--;
        }
      game.close(j);
      return true;
    },
  },
  rocket: {
    aim: 'Now tap the tile you want to knock off.',
    use(game, r, c) {
      const j = game.holeAt(r, c),
        h = game.b.holes[j];
      if (!h || h.sand) return false;
      h.cells = h.cells.filter(([y, x]) => y + h.r !== r || x + h.c !== c);
      const cat = game.b.cats.find(q => !q.gone && q.k === h.k);
      if (cat) {
        cat.gone = true;
        game.took(j, cat);
      }
      return true;
    },
  },
};
return {BOOSTERS};
})();
const module8 = (() => { // pieces/color-path.js
// Coloured squares of the floor. Only holes of the same colour can move onto them. Cats stand on them as on any floor.
// board.paths: [[r, c, colour], ...]
const {CELL, inkOf, isMouse} = module6;

// Pink is the only colour seen so far whose edge differs from the rim of its holes.
const EDGE = {p: '#ffb1db'};
const FILL = {
  b: '#4087bf',
  p: '#ed8dbf',
  y: '#edc732',
  g: '#97c10e',
  w: '#c1dde3',
  u: '#b36ed3',
  o: '#cf762b',
  r: '#cd5158',
};

function tile([r, c, k]) {
  const edge = EDGE[k] ?? inkOf(k)[0],
    square = (inset, radius, fill) =>
      `<rect x="${c * CELL + inset}" y="${r * CELL + inset}" width="${CELL - 2 * inset}" height="${CELL - 2 * inset}" rx="${radius}" ${fill}/>`;
  // Colours not measured yet: the edge, a little darker.
  return (
    square(3, 9, `fill="${edge}"`) +
    square(6.7, 6, FILL[k] ? `fill="${FILL[k]}"` : `fill="${edge}"`) +
    (FILL[k] ? '' : square(6.7, 6, 'fill="#000" fill-opacity=".16"'))
  );
}

const exported = {
  name: 'color-path',
  on: board => !!board.paths?.length,
  // Which paths a hole can use is settled at the start and never changes: the real colour of a hidden or cheese-covered hole,
  // and the first, inner colour of a layered one.
  prepare(game) {
    if (game.b.paths?.length) for (const h of game.allHoles) h.path ??= (isMouse(h.k) ? h.layers[0].k : h.k)[0];
  },
  bars: (board, h, r, c) => !!board.paths?.some(([y, x, k]) => y === r && x === c && (h.sand || k !== h.path)),
  floor: board => (board.paths ?? []).map(tile).join(''),
  words: {
    line: {
      path(board, k, cells, {place}) {
        (board.paths ??= []).push(...cells.map(cell => [...place(cell), k]));
      },
    },
  },
};
return {default: exported};
})();
const module9 = (() => { // draw/shapes.js
// Drawing helpers that work on the cells of a hole. All return SVG text; positions are in SVG units inside the hole.
const {CELL} = module6;

// Path around a set of cells, moved outwards by `out` (inwards if negative).
// `radius` rounds the outer corners, `hollow` the ones that point inwards.
function outline(cells, out, radius, hollow = radius) {
  const has = new Set(cells.map(q => q[0] + ',' + q[1])),
    next = new Map();
  const add = (a, b) => {
    const k = a + '';
    next.has(k) ? next.get(k).push(b) : next.set(k, [b]);
  };
  for (const [r, c] of cells) {
    if (!has.has(r - 1 + ',' + c)) add([c, r], [c + 1, r]);
    if (!has.has(r + ',' + (c + 1))) add([c + 1, r], [c + 1, r + 1]);
    if (!has.has(r + 1 + ',' + c)) add([c + 1, r + 1], [c, r + 1]);
    if (!has.has(r + ',' + (c - 1))) add([c, r + 1], [c, r]);
  }
  let d = '';
  while (next.size) {
    const start = [...next.keys()][0].split(',').map(Number),
      loop = [start];
    let at = start,
      dir = null;
    do {
      const k = at + '',
        outs = next.get(k);
      // Where two cells touch by a corner, turn right to stay on the same cell.
      let n = 0;
      if (outs.length > 1 && dir)
        n = Math.max(
          0,
          outs.findIndex(o => o[0] - at[0] === -dir[1] && o[1] - at[1] === dir[0]),
        );
      const to = outs.splice(n, 1)[0];
      if (!outs.length) next.delete(k);
      dir = [to[0] - at[0], to[1] - at[1]];
      at = to;
      loop.push(at);
    } while (at + '' !== start + '');
    loop.pop();
    const n = loop.length,
      corners = [];
    for (let i = 0; i < n; i++) {
      const p = loop[(i + n - 1) % n],
        q = loop[i],
        s = loop[(i + 1) % n],
        a = [q[0] - p[0], q[1] - p[1]],
        b = [s[0] - q[0], s[1] - q[1]];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      corners.push({x: q[0] * CELL + (a[1] + b[1]) * out, y: q[1] * CELL - (a[0] + b[0]) * out, a, b});
    }
    corners.forEach((q, i) => {
      const f = v => +v.toFixed(1),
        R = q.a[0] * q.b[1] > q.a[1] * q.b[0] ? radius : hollow;
      d += `${i ? 'L' : 'M'}${f(q.x - q.a[0] * R)} ${f(q.y - q.a[1] * R)}Q${f(q.x)} ${f(q.y)} ${f(q.x + q.b[0] * R)} ${f(q.y + q.b[1] * R)}`;
    });
    d += 'Z';
  }
  return d;
}

// One filled ring of a hole's rim, `inset` units inside its edge.
const ring = (cells, inset, fill) =>
  `<path d="${outline(cells, -inset, Math.max(1.5, 13 - inset), 3 + inset * 0.8)}" fill="${fill}"/>`;

const perCell = (cells, svg) =>
  cells.map(([r, c]) => `<g transform="translate(${c * CELL} ${r * CELL})">${svg}</g>`).join('');

const number = (x, y, n, size = 44, edge = '#2e6001') =>
  `<text x="${x}" y="${y}" font-size="${size}" class="num" stroke="${edge}">${n}</text>`;

// Where the game puts things on a hole:
//   row, column       its longest straight line of cells each way, as {at, from, to}
//   onRow, onColumn   [x, y] of the middle of those lines
//   full, square      is the hole a rectangle, or even a square?
//   centre            [x, y] for a lock, a star or the number on ice: the middle of a rectangle, else of the longer line
//   middle            [x, y] of the middle of the box around the hole
function layoutOf(cells) {
  const middleOf = v => {
    const s = cells.map(q => q[v]);
    return ((Math.min(...s) + Math.max(...s) + 1) * CELL) / 2;
  };
  const longest = v => {
    const lines = [];
    for (const at of new Set(cells.map(q => q[v]))) {
      for (const p of cells
        .filter(q => q[v] === at)
        .map(q => q[1 - v])
        .sort((a, b) => a - b)) {
        const last = lines.at(-1);
        if (last?.at === at && last.to === p) last.to++;
        else lines.push({at, from: p, to: p + 1});
      }
    }
    return lines.sort((a, b) => b.to - b.from - (a.to - a.from))[0];
  };
  const row = longest(0),
    column = longest(1),
    middle = [middleOf(1), middleOf(0)];
  const onRow = [((row.from + row.to) * CELL) / 2, row.at * CELL + 50];
  const onColumn = [column.at * CELL + 50, ((column.from + column.to) * CELL) / 2];
  const full = cells.length * CELL * CELL === middle[0] * middle[1] * 4;
  const centre = full ? middle : row.to - row.from >= column.to - column.from ? onRow : onColumn;
  return {row, column, onRow, onColumn, full, square: middle[0] === middle[1], centre, middle};
}

// The striped floor under a rope or a barricade.
const stripes = (id, cells) =>
  `<defs><pattern id="${id}" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><path d="M0 0H34V34H0Z" fill="#f7cd6e"/><path d="M0 0H15V34H0Z" fill="#a3896e"/></pattern></defs>` +
  cells
    .map(([r, c]) => `<rect x="${c * CELL + 4}" y="${r * CELL + 4}" width="92" height="92" rx="9" fill="url(#${id})"/>`)
    .join('');
return {outline, ring, perCell, number, layoutOf, stripes};
})();
const module10 = (() => { // pieces/barricade.js
// A fish bone across striped squares, from a grey block with a paw. All of it is closed. Each cat that falls, of any colour,
// opens the square at the head's end.
// board.barricades: [{block: [r, c], cells: [[r, c], ...]}, ...], the cells from the block outwards.
const {CELL} = module6;
const {stripes} = module9;

const middle = ([r, c]) => [c * CELL + 50, r * CELL + 50];
const BONE = '#fffdf3',
  LINE = '#6b4c33';

function draw({block, cells}, id) {
  const [x, y] = middle(block),
    paw = [
      [50, 60, 21, 17],
      [24, 40, 9, 11],
      [42, 26, 9, 11],
      [60, 26, 9, 11],
      [77, 40, 9, 11],
    ].map(([cx, cy, rx, ry]) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`);
  const tile = `<g transform="translate(${x - 50} ${y - 50})"><rect x="2" y="2" width="96" height="96" rx="7" fill="#dad9d6" stroke="#8d8d8b" stroke-width="4"/><path d="M6 84H94V90Q94 94 90 94H10Q6 94 6 90Z" fill="#b9b9b8"/><g fill="#ff8080" stroke="#ff1717" stroke-width="3">${paw.join('')}</g></g>`;
  if (!cells.length) return tile;
  // Along each square: the backbone with its ribs. At a bend it turns in the middle of the square.
  const way = [block, ...cells].map(middle),
    [hx, hy] = way.at(-1),
    [px, py] = way.at(-2),
    [dx, dy] = [Math.sign(hx - px), Math.sign(hy - py)],
    d = 'M' + way.map(p => p.join(' ')).join('L') + `L${hx + dx * 20} ${hy + dy * 20}`,
    ribs = way.slice(1).flatMap(([x1, y1], i) => {
      const [x0, y0] = way[i],
        [ux, uy] = [Math.sign(x1 - x0), Math.sign(y1 - y0)];
      return [-38, -12, 14].map(
        at => `M${x1 + ux * at - uy * 15} ${y1 + uy * at - ux * 15}L${x1 + ux * at + uy * 15} ${y1 + uy * at + ux * 15}`,
      );
    }),
    turn = (Math.atan2(dy, dx) * 180) / Math.PI,
    bone = `<path d="${d}${ribs.join('')}" fill="none" stroke-linecap="round"`;
  return (
    stripes('w' + id, cells) +
    `${bone} stroke="${LINE}" stroke-width="16"/>${bone} stroke="${BONE}" stroke-width="10"/>` +
    `<g transform="translate(${hx} ${hy}) rotate(${turn})"><path d="M14-20L42 0 14 20Q22 0 14-20Z" fill="${BONE}" stroke="${LINE}" stroke-width="4" stroke-linejoin="round"/><circle cx="27" cy="-3" r="3" fill="${LINE}"/></g>` +
    tile
  );
}

const exported = {
  name: 'barricade',
  on: board => !!board.barricades?.length,
  bars: (board, h, r, c) =>
    !!board.barricades?.some(({block, cells}) => [block, ...cells].some(([y, x]) => y === r && x === c)),
  catTaken(game) {
    for (const bar of game.b.barricades ?? []) bar.cells.pop();
  },
  extras: board => (board.barricades ?? []).map((bar, i) => ['w' + i, draw(bar, i), 0, 0]),
  words: {
    line: {
      barricade(board, block, cells, {place}) {
        (board.barricades ??= []).push({block: place(block), cells: cells.map(place)});
      },
    },
  },
};
return {default: exported};
})();
const module11 = (() => { // pieces/layer.js
// A hole under the hole: when the top one is full, the next colour opens.
// hole.layers: [{k, need}, ...] from the top down. Without `need` a layer takes one cat for each cell.
const {inkOf, isMouse} = module6;

const exported = {
  name: 'layer',
  applies: h => h.layers?.length > (isMouse(h.k) ? 1 : 0),
  refill(h) {
    const next = h.layers.shift();
    if (!next) return false;
    h.k = next.k;
    h.need = next.need ?? h.cells.length;
    return true;
  },
  rim: h => h.layers[0] && inkOf(h.layers[0].k),
  words: {
    hole: {
      layer(h, [k, need]) {
        (h.layers ??= []).push(need ? {k, need: +need} : {k});
      },
    },
  },
};
return {default: exported};
})();
const module12 = (() => { // draw/sprites.js
// Pictures cut from the game by tools/make_sprites.py and tools/make_poses.py, in images/cats/.
// Each one shows a cell and a tenth of a cell around it.
const picture = (name, y = 0) =>
  `<image href="img/cats/${name}.webp?v=5b1eeab9" x="-10" y="${y - 10}" width="120" height="120"/>`;

const star = (x, y, scale) =>
  `<g transform="translate(${x} ${y}) scale(${scale}) translate(-73.500 -13)">${picture('star')}</g>`;
const stars = (x, y) => star(x - 17, y - 26, 0.85) + star(x + 18, y - 23, 0.5) + star(x + 5, y + 10, 0.78);

// A cat whose colour nobody has seen yet.
const UNKNOWN =
  '<path d="M20 93C11 72 12 48 19 34L18 9 39 21Q50 18 61 21L82 9 81 34C88 48 89 72 80 93Q50 100 20 93Z" fill="#b9a68f" stroke="#6b5540" stroke-width="4.500" stroke-linejoin="round"/><text x="50" y="72" font-size="46" class="num" stroke="#6b5540">?</text>';
return {picture, star, stars, UNKNOWN};
})();
const module13 = (() => { // pieces/star.js
// Starry holes take only starry cats of their colour. The star is part of the colour: "r*" and "r" never match.
const {CELL} = module6;
const {star, stars} = module12;

const exported = {
  name: 'star',
  applies: h => h.k.includes('*'),
  inside(h, {centre, onRow, onColumn, full}) {
    if (!h.k[1]) return '';
    // A bent hole has a second group of stars, on its other arm. Where the arms cross there is room for one only.
    const other = onRow === centre ? onColumn : onRow,
      apart = Math.hypot(other[0] - centre[0], other[1] - centre[1]) >= CELL;
    return stars(...centre) + (!full && h.cells.length > 3 && apart ? stars(...other) : '');
  },
  onCat: q => (q.k[1] ? star(73.5, 13, 1) : ''),
  words: {
    hole: {
      star(h) {
        h.k += '*';
      },
    },
    cat: {
      star(q) {
        q.k += '*';
      },
    },
  },
};
return {default: exported};
})();
const module14 = (() => { // pieces/sand.js
// A block that can be dragged about but takes no cats.
// hole.sand: true. Ropes and scratchers set it too, because they take no cats either.
const {outline, ring, perCell} = module9;

const GRAINS =
  '<path d="M12 34Q34 22 56 32T100 28V52Q76 62 50 52T0 58V40Z" fill="#d9c79f" opacity=".5"/><circle cx="26" cy="30" r="3" fill="#f659e8"/><circle cx="70" cy="66" r="3" fill="#7eeaf5"/><circle cx="58" cy="22" r="2.500" fill="#fff"/><circle cx="34" cy="76" r="2.500" fill="#b9a68a"/><circle cx="80" cy="42" r="2" fill="#fff"/>';

const exported = {
  name: 'sand',
  applies: h => !!h.sand && !h.rope && !h.hands,
  ground(h, id) {
    if (!h.sand) return '';
    const inner = outline(h.cells, -14.5, 1, 12);
    return (
      ring(h.cells, 0, '#6b5540') +
      ring(h.cells, 3.4, '#efeae0') +
      ring(h.cells, 7.6, '#d7cfbf') +
      ring(h.cells, 11.6, '#a99679') +
      `<path d="${inner}" fill="#e6dcc5"/><clipPath id="c${id}"><path d="${inner}"/></clipPath><g clip-path="url(#c${id})">${perCell(h.cells, GRAINS)}</g>`
    );
  },
  tile: {char: '~', make: () => ({sand: true})},
};
return {default: exported};
})();
const module15 = (() => { // pieces/sandcastle.js
// Sand with a castle on it, which never moves (level 700). For the rules it is wall: board.castles only lists which of
// the walls are drawn this way.
const {CELL} = module6;
const sand = module14.default;

const CASTLE =
  '<g stroke="#8a6f4e" stroke-width="3" stroke-linejoin="round" fill="#b9a383">' +
  '<path d="M-30 24V-2h9v7h8v-7h9v26ZM4 24V-2h9v7h8v-7h9v26Z"/><path d="M-14 24V-18h7v8h5v-8h4v8h5v-8h7v42Z"/>' +
  '<path d="M-6 24V13a6 7 0 0 1 12 0v11Z" fill="#7a6244"/><path d="M0-18V-36" fill="none"/><path d="M1-36l15 5-15 6Z" fill="#e8413c"/></g>';

// The cells that hang together.
function blocks(cells) {
  const left = [...cells],
    out = [];
  while (left.length) {
    const block = [left.shift()];
    for (const [r, c] of block)
      for (let i = left.length - 1; i >= 0; i--)
        if (Math.abs(left[i][0] - r) + Math.abs(left[i][1] - c) === 1) block.push(...left.splice(i, 1));
    out.push(block);
  }
  return out;
}

const exported = {
  name: 'sandcastle',
  on: board => !!board.castles?.length,
  floor: board =>
    blocks(board.castles ?? [])
      .map((cells, i) => {
        // In the middle of the block, or on the cell nearest to it if the middle lies outside.
        const mean = [0, 1].map(k => cells.reduce((n, q) => n + q[k], 0) / cells.length),
          far = ([r, c]) => Math.hypot(r - mean[0], c - mean[1]),
          [r, c] = cells.some(q => far(q) < 0.75) ? mean : cells.reduce((a, q) => (far(q) < far(a) ? q : a));
        return sand.ground({sand: true, cells}, 'castle' + i + cells[0].join('-')) + `<g transform="translate(${c * CELL + 50} ${r * CELL + 50})">${CASTLE}</g>`;
      })
      .join(''),
};
return {default: exported};
})();
const module16 = (() => { // pieces/rope.js
// Striped floor with a rope across it. It cannot be moved, and is gone once enough cats with scissors
// of its colour have been taken.
// hole.rope: {key: colour, n: strands left}. cat.cut: the colour of the scissors it holds.
const {CELL, SIDES, inkOf} = module6;
const {stripes} = module9;

function draw(h, id) {
  const [fill, line] = inkOf(h.rope.key);
  // The strands follow the cells from one end of the shape to the other.
  const left = new Map(h.cells.map(q => [q + '', q]));
  const beside = q =>
    Object.values(SIDES)
      .map(d => left.get([q[0] + d[0], q[1] + d[1]] + ''))
      .filter(Boolean);
  const way = [h.cells.find(q => beside(q).length < 2) ?? h.cells[0]];
  for (let q = way[0]; q;) {
    left.delete(q + '');
    q = beside(q)[0];
    if (q) way.push(q);
  }
  const strand = at => {
    // Strands lie side by side: each point moves across the rope, and at a bend across both arms.
    const across = (p, q) => (p && q ? [p[0] - q[0], q[1] - p[1]] : [0, 0]);
    const points = way.map((q, i) => {
        const before = across(way[i - 1], q),
          after = across(q, way[i + 1]),
          shift = v => (before[v] === after[v] ? before[v] : before[v] + after[v]) * at;
        return [q[1] * CELL + 50 + shift(0), q[0] * CELL + 50 + shift(1)];
      }),
      d = 'M' + points.map(p => p.join(' ')).join('L');
    const knot = ([x, y]) =>
      `<path d="M${x - 5} ${y}h10v24h-10Z" fill="${fill}" stroke="${line}" stroke-width="4"/><circle cx="${x}" cy="${y}" r="14" fill="${fill}" stroke="${line}" stroke-width="4"/>`;
    return `<g fill="none" stroke-linejoin="round"><path d="${d}" stroke="${line}" stroke-width="14"/><path d="${d}" stroke="${fill}" stroke-width="7"/></g>${knot(points[0])}${knot(points.at(-1))}`;
  };
  return `${stripes('r' + id, h.cells)}${Array.from({length: h.rope.n}, (_, i) => strand((i - (h.rope.n - 1) / 2) * 33)).join('')}`;
}

function scissors(k) {
  const [fill, line] = inkOf(k),
    ring = k === 'w' ? '#c6dce3' : fill;
  return `<g transform="translate(20 34)" stroke="${line}" stroke-width="4" stroke-linejoin="round"><path d="M-22-24Q-14-32-9-24L8 6-2 12ZM14-34Q24-34 21-24L8 10-3 4Z" fill="#959595"/><g fill="none"><circle cx="-8" cy="25" r="10" stroke-width="13"/><circle cx="23" cy="19" r="10" stroke-width="13"/><g stroke="${ring}" stroke-width="6"><circle cx="-8" cy="25" r="10"/><circle cx="23" cy="19" r="10"/></g></g></g>`;
}

const exported = {
  name: 'rope',
  applies: h => !!h.rope,
  prepare(game) {
    for (const h of game.b.holes) if (h.rope) h.sand = true;
  },
  holds: h => h.rope?.n > 0,
  catTaken(game, cat) {
    if (cat.cut)
      for (const h of game.b.holes) if (h.rope?.key === cat.cut && h.rope.n > 0 && !--h.rope.n) h.gone = true;
  },
  cover: (h, id) => (h.rope ? draw(h, id) : ''),
  held: q => (q.cut ? scissors(q.cut) : ''),
  tile: {char: '=', make: () => ({sand: true, rope: {key: 'w', n: 1}})},
  words: {
    hole: {
      rope(h, [key, n]) {
        h.rope = {key, n: +n};
      },
    },
    cat: {
      scissors(q, [k]) {
        q.cut = k;
      },
    },
  },
};
return {default: exported};
})();
const module17 = (() => { // pieces/scratcher.js
// A scratching board. It cannot be moved, and is gone once enough cats with a paw have been taken.
// hole.hands: how many it still needs. cat.key: 'hand' marks such a cat.
// hole.under: {cats, holes} hidden below it, which join the board when it breaks.
const {outline, number, perCell} = module9;

const WAVES =
  '<path d="M22 32Q36 20 50 32T78 32M22 52Q36 40 50 52T78 52M22 72Q36 60 50 72T78 72" fill="none" stroke="#7d6449" stroke-width="5" stroke-linecap="round"/>';
const PAW =
  '<g transform="translate(20 70) rotate(-18)" stroke="#4d3826" stroke-width="4" stroke-linejoin="round"><path d="M-10-6H10L12 28H-12Z" fill="#fff8ea"/><path d="M-17-18Q-18-34-8-32 0-42 8-32 18-34 17-18 16-4 0-4-16-4-17-18Z" fill="#8a6a4c"/><circle cy="-15" r="5.500" fill="#ffb3b8" stroke="none"/><path d="M-9-25h.1M0-28h.1M9-25h.1" stroke="#ffb3b8" stroke-width="6" stroke-linecap="round"/></g>';

const exported = {
  name: 'scratcher',
  applies: h => h.hands > 0,
  prepare(game) {
    for (const h of game.b.holes) if (h.hands) h.sand = true;
  },
  holds: h => h.hands > 0,
  hidden: h => h.under?.cats.length ?? 0,
  catTaken(game, cat) {
    if (cat.key !== 'hand') return;
    // A paw goes to one block. With several, the game draws one of them; here it is the first, or the last if board.paws says so.
    const blocks = game.b.holes.filter(h => h.hands > 0),
      h = blocks.at(game.b.paws === 'last' ? -1 : 0);
    if (!h || --h.hands) return;
    h.gone = true;
    if (!h.under) return;
    game.b.cats.push(...h.under.cats);
    game.b.holes.push(...h.under.holes.map(q => ({layers: [], ...q})));
    delete h.under;
  },
  cover(h, id, {centre: [x, y]}) {
    if (!h.hands) return '';
    return (
      `<path d="${outline(h.cells, -5, 13)}" fill="#a58d70" stroke="#4d3826" stroke-width="5"/>` +
      `<path d="${outline(h.cells, -14, 8)}" fill="none" stroke="#6d553e" stroke-width="4"/>` +
      perCell(h.cells, WAVES) +
      number(x, y + 17, h.hands, 50, '#4d3826')
    );
  },
  held: q => (q.key === 'hand' ? PAW : ''),
  tile: {char: '%', make: () => ({hands: 1})},
  words: {
    hole: {
      hands(h, [n]) {
        h.hands = +n;
      },
    },
  },
};
return {default: exported};
})();
const module18 = (() => { // pieces/ice-hole.js
// A frozen hole. It cannot be moved, and melts by one each time any hole is full. In a layered hole every layer counts.
// hole.ice: how many holes or layers still have to be filled.
const {outline, ring, number, perCell} = module9;

const SHARDS =
  '<path d="M0 22 46 0 74 40 30 62Z" fill="#fff" opacity=".28"/><path d="M74 40 100 14V74L52 100Z" fill="#00d3ef" opacity=".55"/><path d="M0 70 30 62 52 100H8Z" fill="#fff" opacity=".4"/><path d="M0 22 46 0 74 40 30 62ZM74 40 100 14M30 62 52 100 74 40M0 70 30 62" fill="none" stroke="#fff" stroke-width="1.200" opacity=".6"/>';

const exported = {
  name: 'ice-hole',
  applies: h => h.ice > 0,
  holds: h => h.ice > 0,
  holeFilled(game) {
    for (const h of game.allHoles) if (h.ice > 0) h.ice--;
  },
  cover(h, id, {centre: [x, y]}) {
    if (!(h.ice > 0)) return '';
    return (
      `<clipPath id="c${id}"><path d="${outline(h.cells, -8, 5, 12)}"/></clipPath>` +
      ring(h.cells, 0, '#007697') +
      ring(h.cells, 3.8, '#00d7fd') +
      ring(h.cells, 8, '#6fe7e6') +
      `<g clip-path="url(#c${id})">${perCell(h.cells, SHARDS)}</g>` +
      number(x, y + 18, h.ice, 52)
    );
  },
  words: {
    hole: {
      ice(h, [n]) {
        h.ice = +n;
      },
    },
  },
};
return {default: exported};
})();
const module19 = (() => { // pieces/dynamite.js
// Dynamite on a hole. Each time another hole is full its number goes down by one, and at zero the level is lost.
// hole.dynamite: how many other holes set it off.
const {number} = module9;

const armed = game => game.allHoles.filter(h => h.dynamite !== undefined && !h.gone);
const stick = x =>
  `<rect x="${x - 9}" y="-34" width="18" height="80" rx="5" fill="#e52c33" stroke="#7d1420" stroke-width="3"/><rect x="${x - 5}" y="-30" width="5" height="70" rx="2" fill="#ff8f96"/>`;
const STICKS =
  '<path d="M-17-34Q-20-46-8-44M0-34Q-2-48 9-46M17-34Q17-44 25-41" fill="none" stroke="#a4643a" stroke-width="4" stroke-linecap="round"/>' +
  [-17, 0, 17].map(stick).join('') +
  '<rect x="-28" y="-13" width="56" height="45" rx="7" fill="#4c4c4c" stroke="#262626" stroke-width="3"/><rect x="-17" y="-6" width="34" height="31" rx="4" fill="#c3c3c3"/>';

const exported = {
  name: 'dynamite',
  applies: h => h.dynamite !== undefined,
  holeFilled(game) {
    // It goes off at once, even if its own hole would be full a moment later in the same drag.
    for (const h of armed(game)) if (--h.dynamite <= 0) h.blown = true;
  },
  lost: game => game.allHoles.some(h => h.blown),
  over(h, {centre: [x, y]}) {
    if (h.dynamite === undefined) return '';
    const digits = number(0, 21, Math.max(0, h.dynamite), 32).replace('class="num"', 'class="num" style="fill:#04ff00"');
    return `<g transform="translate(${x} ${y})">${STICKS}${digits}</g>`;
  },
  words: {
    hole: {
      dynamite(h, [n]) {
        h.dynamite = +n;
      },
    },
  },
};
return {default: exported};
})();
const module20 = (() => { // pieces/hidden-hole.js
// A grey hole that does not show its colour until enough holes have been filled. It can be moved, but takes no cat until then.
// hole.hidden: how many holes or layers still have to be filled.
const {number, outline, perCell, ring} = module9;

const MARK =
  '<g fill="#e5e5e3"><path d="M22 20 34 16 42 22 54 13 62 46 26 52Z"/><circle cx="72" cy="88" r="4"/></g><path d="M62 64Q66 54 76 58T76 72L73 79" fill="none" stroke="#e5e5e3" stroke-width="7" stroke-linecap="round"/>';

const exported = {
  name: 'hidden-hole',
  applies: h => h.hidden > 0,
  shut: h => h.hidden > 0,
  holeFilled(game) {
    for (const h of game.allHoles) if (h.hidden > 0) h.hidden--;
  },
  cover(h, id, {centre: [x, y]}) {
    if (!(h.hidden > 0)) return '';
    return (
      `<clipPath id="c${id}"><path d="${outline(h.cells, -14, 2, 12)}"/></clipPath>` +
      ring(h.cells, 0, '#656564') +
      ring(h.cells, 4, '#d0d0ce') +
      ring(h.cells, 9, '#b1b1af') +
      ring(h.cells, 13, '#676666') +
      `<g clip-path="url(#c${id})">${perCell(h.cells, MARK)}</g>` +
      number(x, y + 17, h.hidden, 48)
    );
  },
  words: {
    hole: {
      hidden(h, [n]) {
        h.hidden = +n;
      },
    },
  },
};
return {default: exported};
})();
const module21 = (() => { // pieces/axis-lock.js
// A fish bone on a hole or a sand block: it can only be dragged along the bone.
// hole.axis: 'v' (up and down) or 'h' (left and right). A number on it: see count-axis-lock.js.
const {number} = module9;

const badge = (x, y, n) =>
  `<circle cx="${x}" cy="${y}" r="21" fill="#f6dcb4" stroke="#5a3a34" stroke-width="4"/>${number(x, y + 10, n, 30).replace('class="num"', 'class="num" style="fill:#1d1210;stroke:none"')}`;

function bone(h, {row, column, onRow, onColumn, centre, full}) {
  const upright = h.axis === 'v',
    line = upright ? column : row,
    cells = line.to - line.from;
  const length = cells > 1 ? 170 : 92,
    end = length / 2,
    count = Math.max(2, Math.round((length - 58) / 19));
  const ribs = Array.from(
    {length: count},
    (_, i) => `M-10 ${(-end + 32 + ((i + 0.5) * (length - 62)) / count).toFixed(1)}H10`,
  ).join('');
  const spine = `M0 ${-end + 26}V${end - 24}`;
  const ends = `M0 ${-end}Q4 ${-end} 18 ${-end + 17} 22 ${-end + 28} 12 ${-end + 29}H-12Q-22 ${-end + 28}-18 ${-end + 17}-4 ${-end} 0 ${-end}ZM0 ${end - 28}Q8 ${end - 28} 14 ${end - 33} 22 ${end - 24} 16 ${end - 15} 6 ${end} 0 ${end}T-16 ${end - 15}Q-22 ${end - 24}-14 ${end - 33}-8 ${end - 28} 0 ${end - 28}Z`;
  const [x, y] = full ? centre : upright ? onColumn : onRow;
  return `<g transform="translate(${x} ${y}) rotate(${upright ? 0 : -90})" stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="${spine}${ribs}" stroke="#5a3a34" stroke-width="13"/><path d="${ends}" stroke="#5a3a34" stroke-width="5"/><path d="${spine}${ribs}" stroke="#fff8ea" stroke-width="8"/><path d="${ends}" fill="#fff8ea"/><circle cx="5" cy="${-end + 16}" r="3" fill="#3a2420"/><path d="M0 ${end - 17}v8M-8 ${end - 19}l-3 5M8 ${end - 19}l3 5" stroke="#c9b48f" stroke-width="2.500"/></g>${h.turns ? badge(x, y, h.turns) : ''}`;
}

const exported = {
  name: 'axis-lock',
  applies: h => !!h.axis,
  blocksMove: (h, dr, dc) => (h.axis === 'v' && dc !== 0) || (h.axis === 'h' && dr !== 0),
  over: (h, layout) => (h.axis ? bone(h, layout) : ''),
  words: {
    hole: {
      axis(h, [way]) {
        h.axis = way;
      },
    },
  },
};
return {default: exported};
})();
const module22 = (() => { // pieces/count-axis-lock.js
// A fish bone with a number: the hole keeps to the bone's line until the number is 0. Each time another hole is full it
// goes down by one, and at zero the bone is gone. axis-lock.js draws it and holds the hole.
// hole.turns: how many other holes have to be full.
const exported = {
  name: 'count-axis-lock',
  applies: h => h.turns !== undefined,
  holeFilled(game) {
    for (const h of game.allHoles)
      if (h.turns !== undefined && !h.gone && --h.turns <= 0) {
        delete h.turns;
        delete h.axis;
      }
  },
  words: {
    hole: {
      turns(h, [n]) {
        h.turns = +n;
      },
    },
  },
};
return {default: exported};
})();
const module23 = (() => { // pieces/cat-gate.js
// Fences on some edges of a hole. No cat gets in over a fence.
// hole.gates: [[y, x, side], ...] with the cell inside the hole and 'up', 'down', 'left' or 'right'.
const {CELL, SIDES} = module6;

// Fences above and below a cell are seen from the front, those beside it end on.
function fence([r, c, side]) {
  const x = c * CELL,
    y = r * CELL;
  const bar = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.500"/>`;
  let wood;
  if (side === 'up' || side === 'down') {
    const top = side === 'up' ? y - 21 : y + 69;
    wood =
      bar(x + 3, top + 8, 94, 6) +
      bar(x + 3, top + 19, 94, 6) +
      [3, 24.5, 46, 67.5, 86].map(o => bar(x + o, top, 11, 30)).join('');
  } else {
    const left = side === 'left' ? x + 1 : x + 88;
    wood = [2, 35, 68].map(o => bar(left, y + o, 11, 31)).join('');
  }
  return `<g fill="#fd8121" stroke="#811b06" stroke-width="3">${wood}</g>`;
}

const exported = {
  name: 'cat-gate',
  applies: h => h.gates?.length > 0,
  refuses: (h, y, x, side) => !!h.gates?.some(g => g[0] === y && g[1] === x && g[2] === side),
  over: h => (h.gates ?? []).map(fence).join(''),
  words: {
    hole: {
      // Every outer edge on that side of the hole.
      gate(h, [side]) {
        const [dr, dc] = SIDES[side],
          inside = ([y, x]) => h.cells.some(q => q[0] === y + dr && q[1] === x + dc);
        h.gates = [...(h.gates ?? []), ...h.cells.filter(q => !inside(q)).map(([y, x]) => [y, x, side])];
      },
    },
  },
};
return {default: exported};
})();
const module24 = (() => { // pieces/key-and-lock.js
// A chained hole. It cannot be moved until enough cats with a key of its colour have been taken.
// hole.lock: {key: colour, n: keys still missing}. cat.key: the colour of the key it holds.
const {CELL, inkOf} = module6;
const {number} = module9;
const {picture} = module12;

function chains(h, {row, column, onRow, onColumn, centre, full, square}) {
  const [fill, line] = inkOf(h.lock.key),
    metal = h.lock.key === 'w' ? '#dfeaf0' : fill;
  const wide = row.to - row.from > column.to - column.from;
  // Chains run along both arms where these cross in the middle, else along the longer one.
  const both = full ? square : onRow + '' === onColumn + '';
  const [x, y] = full ? centre : wide ? onRow : onColumn;
  const flat = [-13, 13].map(o => `M${row.from * CELL + 5} ${y + o}H${row.to * CELL - 5}`).join('');
  const upright = [-13, 13].map(o => `M${x + o} ${column.from * CELL + 5}V${column.to * CELL - 5}`).join('');
  const bars = (wide || both ? flat : '') + (!wide || both ? upright : '');
  const shackle = 'M-15-8V-22A15 15 0 0 1 15-22V-8';
  return `<path d="${bars}" stroke="${line}" stroke-width="11"/><path d="${bars}" stroke="${metal}" stroke-width="6"/><g transform="translate(${x} ${y})"><path d="${shackle}" fill="none" stroke="${line}" stroke-width="13"/><path d="${shackle}" fill="none" stroke="${metal}" stroke-width="7"/><rect x="-25" y="-10" width="50" height="42" rx="9" fill="${metal}" stroke="${line}" stroke-width="4"/>${number(0, 25, h.lock.n, 40)}</g>`;
}

const exported = {
  name: 'key-and-lock',
  applies: h => !!h.lock,
  holds: h => h.lock?.n > 0,
  catTaken(game, cat) {
    // One key opens one padlock: the first hole in the level's own order that still has one of that colour (level 1697 has two).
    const h = cat.key && game.b.holes.find(h => h.lock?.key === cat.key && h.lock.n > 0);
    if (h) h.lock.n--;
  },
  over: (h, layout) => (h.lock?.n > 0 ? chains(h, layout) : ''),
  held: q => (q.key && q.key !== 'hand' ? picture('key-' + q.key) : ''),
  words: {
    hole: {
      lock(h, [key, n]) {
        h.lock = {key, n: +n};
      },
    },
    cat: {
      key(q, [k]) {
        q.key = k;
      },
    },
  },
};
return {default: exported};
})();
const module25 = (() => { // pieces/combined.js
// Holes sewn together: they move as one until one of them closes.
// board.ties: [[hole, hole], ...]
const {CELL, SIDES} = module6;

const STITCH =
  '<path d="M-9-34 9-22M9-34-9-22M-9 22 9 34M9 22-9 34" stroke="#5a2f16" stroke-width="6" stroke-linecap="round"/><path d="M0 0-18-12V12Z" fill="#46d9ff" stroke="#16708f" stroke-width="3" stroke-linejoin="round"/><path d="M0 0 18-12V12Z" fill="#ff7ad0" stroke="#8c1859" stroke-width="3" stroke-linejoin="round"/><circle r="6" fill="#d8f25a" stroke="#5c7a00" stroke-width="3"/>';

const exported = {
  name: 'combined',
  on: board => board.ties?.length > 0,
  partners: (board, i) => board.ties.filter(t => t.includes(i)).map(([a, b]) => (a === i ? b : a)),
  holeClosed(game, j) {
    game.b.ties = game.b.ties.filter(t => !t.includes(j));
  },
  // A bow on every edge the two holes share.
  extras: board =>
    board.ties.map(([p, q]) => {
      const a = board.holes[p],
        z = board.holes[q];
      let svg = '';
      for (const [r, c] of a.cells)
        for (const [y, x] of Object.values(SIDES)) {
          if (z.cells.some(o => o[0] + z.r === r + a.r + y && o[1] + z.c === c + a.c + x))
            svg += `<g transform="translate(${(c + 0.5 + x / 2) * CELL} ${(r + 0.5 + y / 2) * CELL}) rotate(${y ? 90 : 0})">${STITCH}</g>`;
        }
      return [`t${p}_${q}`, svg, a.c * CELL, a.r * CELL];
    }),
  words: {
    line: {
      tie(board, where, [other], {holeOn}) {
        board.ties.push([holeOn(where), holeOn(other)]);
      },
    },
  },
};
return {default: exported};
})();
const module26 = (() => { // pieces/box.js
// A box at the edge of the board. Its cats jump out one by one when a hole of the right colour stops in front of it.
// box: {r, c, dir, queue}. r and c are the cell in front of it, dir is the side of that cell it stands on.
// queue: [{k, key, cut}, ...] with the front cat first. A cat without k is one nobody has seen yet.
const {SIDES, inkOf} = module6;
const {number} = module9;
const {picture, star, UNKNOWN} = module12;

function draw(b, {cat, held}) {
  const [front, second] = b.queue,
    up = b.dir === 'up',
    down = b.dir === 'down',
    top = down ? 4 : -9;
  // Boxes below the board show their cats from behind, all others from the front.
  const show = (q, y) => {
    if (!q) return '';
    const body = !q.k ? UNKNOWN : down ? picture('behind-' + q.k[0], -20) + (q.k[1] ? star(73.5, -7, 1) : '') : cat(q);
    return `<g transform="translate(0 ${y})">${body}</g>`;
  };
  const cats = down
    ? show(front, front?.k ? 0 : -19) +
      show(second, second?.k ? 35 : 16) +
      [front, second].map((q, i) => (q ? `<g transform="translate(0 ${35 * i - 65})">${held(q)}</g>` : '')).join('')
    : show(second, up ? -14 : -30) + show(front, up ? 19 : -8);
  // The side that opens onto the board has no flap.
  const flaps =
    (b.dir === 'right' ? '' : `M6 ${top + 2} -5 ${top - 4}V66L6 74Z`) +
    (b.dir === 'left' ? '' : `M95 ${top + 2} 106 ${top - 4}V66L95 74Z`);
  // A ball of yarn in the colour of the second cat carries the number of cats, unless only one is left.
  const yarn = second && inkOf(second.k || 'w');
  const ball = second
    ? `<path d="M10 110Q2 118-6 110T-30 111" fill="none" stroke="${yarn[1]}" stroke-width="4.500" stroke-linecap="round"/><circle cx="6" cy="87" r="24" fill="${yarn[0]}" stroke="${yarn[1]}" stroke-width="4"/><path d="M-12 78Q6 66 22 74M-14 92Q8 72 27 84M-4 104Q14 86 28 94" fill="none" stroke="${second.k ? yarn[2] : '#dfe9ec'}" stroke-width="4" opacity=".5"/>${number(6, 102, b.queue.length, 42)}`
    : '';
  return `<g stroke="#7a4f12" stroke-width="4" stroke-linejoin="round"><path d="M6 ${top}H95V84H6Z" fill="#8b691b"/><path d="M8 ${top + 2}H93V${top + 24}H8Z" fill="#a57e27" stroke="none"/><path d="${flaps}" fill="#e1af46"/></g>
<svg x="-20" y="-60" width="140" height="146" viewBox="-20 -60 140 146">${cats}</svg>
<g stroke="#7a4f12" stroke-width="4" stroke-linejoin="round"><path d="M6 74H95V96Q95 100 91 100H10Q6 100 6 96Z" fill="${up ? '#c3952f' : '#8b691b'}"/>${up ? '' : '<path d="M8 75H93V88H8Z" fill="#e1af46" stroke-width="3"/>'}</g>
${ball}`;
}

const exported = {
  name: 'box',
  on: board => board.boxes.some(b => !b.tower),
  isBox: b => !b.tower,
  doors: b => [[b.r, b.c]],
  entry: b => b.dir,
  alwaysOpen: false,
  offset: b => SIDES[b.dir],
  drawBox: draw,
  // Boxes outside the board need more room on their side.
  margins(board, m) {
    const boxes = (board.boxes ?? []).filter(b => !b.tower);
    for (const b of boxes) {
      if (b.dir === 'left' && b.c === 0) m.left = 136;
      if (b.dir === 'right' && b.c === board.w - 1) m.right = 116;
      if (b.dir === 'up' && b.r === 0) m.top = 118;
      if (b.dir === 'down' && b.r === board.h - 1) m.bottom = 124;
    }
    // The yarn hangs out to the left.
    if (boxes.some(b => b.c === 0)) m.left = Math.max(m.left, 60);
  },
  words: {
    line: {
      box(board, where, [dir, ...cats], {place, queue}) {
        const [r, c] = place(where);
        board.boxes.push({r, c, dir, queue: queue(cats)});
      },
    },
  },
};
return {default: exported};
})();
const module27 = (() => { // pieces/cat-tower.js
// A tower on the board with cats queueing on it. They jump into a matching hole on any side, also without a drag.
// box: {r, c, tower: true, queue}. Nothing can move onto its cell. The queue is that of box.js.
const {SIDES} = module6;
const {number} = module9;
const {picture, star, UNKNOWN} = module12;

const POST =
  '<path d="M9 86H90V97Q90 103 84 103H15Q9 103 9 97Z" fill="#e89c9c" stroke="#cf8583" stroke-width="2"/><rect x="8" y="8" width="84" height="80" rx="8" fill="#ffc3c1"/><path d="M2 9H12V70Q12 80 22 80H78Q88 80 88 70V9H98V74Q98 92 80 92H20Q2 92 2 74Z" fill="#cdb594" stroke="#8a7155" stroke-width="3.500" stroke-linejoin="round"/>';

const exported = {
  name: 'cat-tower',
  on: board => board.boxes.some(b => b.tower),
  prepare(game) {
    for (const b of game.b.boxes) if (b.tower) game.wall.add(b.r + ',' + b.c);
  },
  isBox: b => !!b.tower,
  doors: b => Object.values(SIDES).map(([dr, dc]) => [b.r + dr, b.c + dc]),
  entry: (b, door) => Object.keys(SIDES).find(s => SIDES[s][0] === b.r - door[0] && SIDES[s][1] === b.c - door[1]),
  alwaysOpen: true,
  offset: () => [0, 0],
  drawBox(b, {held}) {
    const [front] = b.queue;
    if (!front) return POST;
    const cat = front.k
      ? picture('lying-' + front.k[0], -30) +
        (front.k[1] ? star(76, 2, 0.9) : '') +
        `<g transform="translate(4 -21) scale(.92)">${held(front)}</g>`
      : `<g transform="translate(9 -14) scale(.82)">${UNKNOWN}</g>`;
    return POST + cat + number(49, 103, b.queue.length, 44);
  },
  words: {
    line: {
      tower(board, where, cats, {place, queue}) {
        const [r, c] = place(where);
        board.boxes.push({r, c, tower: true, queue: queue(cats)});
      },
    },
  },
};
return {default: exported};
})();
const module28 = (() => { // pieces/angry-cat.js
// A cat with a countdown. The level is lost if it is still there when the time is up.
// cat.angry: seconds left.
const {number} = module9;

const FLAME =
  '<path d="M8 62C-4 30 12 22 20 6 26 12 27 16 27 20 32 8 44 2 46-20 62-8 66 0 66 12 70 10 72 6 72 0 88 14 100 34 92 62Z" fill="#ff7a2a" opacity=".5"/><path d="M30 34C32 18 44 14 48 0 58 10 68 18 68 34Z" fill="#ffd34a" opacity=".55"/>';
const CROSS =
  '<g transform="translate(77 27) scale(.8)" fill="none" stroke-linecap="round"><g stroke="#fff" stroke-width="10"><path d="M-5-16V-5H-16M5-16V-5H16M-5 16V5H-16M5 16V5H16"/></g><path d="M-5-16V-5H-16M5-16V-5H16M-5 16V5H-16M5 16V5H16" stroke="#f2394b" stroke-width="5"/></g>';
const waiting = board => board.cats.filter(q => q.angry && !q.gone);

const exported = {
  name: 'angry-cat',
  on: board => board.cats.some(q => q.angry),
  ticks: board => waiting(board).length > 0,
  tick(game) {
    let lost = false;
    for (const q of waiting(game.b)) if (--q.angry <= 0) lost = true;
    return lost;
  },
  onCat: q => (q.angry ? FLAME + CROSS + number(50, 80, q.angry, 52, '#7a2a2c') : ''),
  words: {
    cat: {
      angry(q, [seconds]) {
        q.angry = +seconds;
      },
    },
  },
};
return {default: exported};
})();
const module29 = (() => { // pieces/extra-time-cat.js
// A cat with a stopwatch. Dropping it adds seconds to the level's timer, which the boards here do not have.
// cat.clock: the seconds, one of 5, 10, 15, 20, 25 and 30.
const {picture} = module12;

const exported = {
  name: 'extra-time-cat',
  on: board => board.cats.some(q => q.clock) || board.boxes.some(b => b.queue.some(q => q.clock)),
  held: q => (q.clock ? picture('clock-' + q.clock) : ''),
  words: {
    cat: {
      clock(q, [seconds]) {
        q.clock = +seconds;
      },
    },
  },
};
return {default: exported};
})();
const module30 = (() => { // pieces/frozen-cat.js
// A cat in a block of ice. No hole can take it, and it is in the way of every hole, until enough other cats have fallen.
// cat.ice: how many cats still have to fall. Cats out of boxes and towers count too.
const {number} = module9;

const exported = {
  name: 'frozen-cat',
  on: board => board.cats.some(q => q.ice > 0),
  keeps: q => q.ice > 0,
  catTaken(game) {
    for (const q of [...game.b.cats, ...game.b.holes.flatMap(h => h.under?.cats ?? [])]) if (!q.gone && q.ice > 0) q.ice--;
  },
  // The block sticks out of the cell by a fifth on each side.
  onCat: q =>
    q.ice > 0
      ? '<image href="img/cats/ice.webp?v=bd7e3b66" x="-20" y="-20" width="140" height="140"/>' + number(50, 68, q.ice, 52)
      : '',
  words: {
    cat: {
      ice(q, [n]) {
        q.ice = +n;
      },
    },
  },
};
return {default: exported};
})();
const module31 = (() => { // pieces/rocat.js
// Star blocks on the floor, all of one colour, that a rocket of that colour clears. A cat that holds a rocket is a
// Rocat: when it falls into a hole, its rocket flies and takes one rocket's worth off every block group of its colour.
// hole.rocket: {key: colour, n: rockets left}. cat.rocket: the colour of the rocket it holds.
const {perCell} = module9;

// Measured in a screenshot of level 750: an orange frame, the colour inside, and a white star.
const FILL = {r: '#f0463c', b: '#2f80ed', g: '#6cc52a'},
  LINE = {r: '#8c1d18', b: '#1b4b8c', g: '#3d7a12'};

function block(k) {
  return (
    '<rect x="6" y="6" width="88" height="88" rx="14" fill="#f6a33a" stroke="#a8581a" stroke-width="5"/>' +
    `<rect x="18" y="18" width="64" height="64" rx="8" fill="${FILL[k]}" stroke="${LINE[k]}" stroke-width="3"/>` +
    `<path d="M50.0 24.0L56.5 41.1L74.7 42.0L60.5 53.4L65.3 71.0L50.0 61.0L34.7 71.0L39.5 53.4L25.3 42.0L43.5 41.1Z" fill="#fff" stroke="#f5c542" stroke-width="3" stroke-linejoin="round"/>`
  );
}

// A rocket standing on the cat's shoulder, its colour on the body.
function rocket(k) {
  return (
    `<g transform="translate(66 46) rotate(28)" stroke="${LINE[k]}" stroke-width="3" stroke-linejoin="round">` +
    '<path d="M-10 6V-14Q0-30 10-14V6Z" fill="#fff"/>' +
    `<rect x="-10" y="-2" width="20" height="8" fill="${FILL[k]}"/>` +
    '<path d="M-10 0L-18 10H-10ZM10 0L18 10H10Z" fill="#ffd23f"/>' +
    '<path d="M-6 6h12v6h-12Z" fill="#888"/>' +
    '<path d="M-10-14Q0-30 10-14Z" fill="#ffd23f"/></g>'
  );
}

const exported = {
  name: 'rocat',
  applies: h => !!h.rocket,
  // The blocks stand on the floor like sand: nothing moves over them, and they do not move.
  prepare(game) {
    for (const h of game.b.holes) if (h.rocket) h.sand = true;
  },
  holds: h => h.rocket?.n > 0,
  catTaken(game, cat) {
    if (cat.rocket)
      for (const h of game.b.holes) if (h.rocket?.key === cat.rocket && h.rocket.n > 0 && !--h.rocket.n) h.gone = true;
  },
  cover: (h, id) => (h.rocket ? perCell(h.cells, block(h.rocket.key)) : ''),
  held: q => (q.rocket ? rocket(q.rocket) : ''),
  tile: {char: '&', make: () => ({sand: true, rocket: {key: 'r', n: 1}})},
  words: {
    hole: {
      rocket(h, [key, n]) {
        h.sand = true;
        h.rocket = {key, n: +n};
      },
    },
    cat: {
      rocket(q, [k]) {
        q.rocket = k;
      },
    },
  },
};
return {default: exported};
})();
const module32 = (() => { // pieces/hidden-cat.js
// A cat whose colour is hidden under a grey "?" (level 800). For the rules it is a cat of its true colour, which is
// its letter in the map; the board only draws it grey. Its card: "If a hole of the same color is placed near it, the
// hidden cat appears and drops into the hole." The board does not reveal it yet: how near "near" is has not been measured.
const {UNKNOWN} = module12;

const exported = {
  name: 'hidden-cat',
  on: board => board.cats.some(q => q.veiled),
  face: q => (q.veiled ? UNKNOWN : ''),
  words: {
    cat: {
      veiled(q) {
        q.veiled = true;
      },
    },
  },
};
return {default: exported};
})();
const module33 = (() => { // pieces/carrier.js
// A cat in a bowl beside its hole (level 850 on). hole.bowl: {k, dr, dc, key?, cut?}: the cat's colour, where its bowl stands
// from the hole's r, c (dr, dc), and a key or scissors it holds. The bowl has the colour of its hole and moves with it. The rules of
// falling are in game.js. When the hole is full first, the bowl goes and the cat stays on the floor where the bowl was
// before that move.
const {CELL, inkOf} = module6;

// The bowl from its own cell: the cat sits in it, and the front of the bowl covers its lower part. cat(q) draws the cat.
const bowlSvg = (h, cat) => {
  const [fill, line] = inkOf(h.k),
    {dr, dc, ...held} = h.bowl;
  return (
    cat(held) +
    `<path d="M12 60H88Q84 94 50 95Q16 94 12 60Z" fill="${fill}" stroke="${line}" stroke-width="5" stroke-linejoin="round"/>`
  );
};

const exported = {
  name: 'carrier-hole',
  on: board => board.holes.some(h => h.bowl),
  extras: (board, {cat}) =>
    board.holes.flatMap((h, i) =>
      h.gone || !h.bowl ? [] : [['o' + i, bowlSvg(h, cat), (h.c + h.bowl.dc) * CELL, (h.r + h.bowl.dr) * CELL]],
    ),
  holeClosed(game, j) {
    const h = game.b.holes[j];
    if (!h.bowl) return;
    const {dr, dc, ...cat} = h.bowl,
      // A full lockdown hole stays on the board, and so does the cat beside it.
      [r, c] = (!h.lockdown && h.bowlBefore) || [h.r + dr, h.c + dc];
    game.b.cats.push({...cat, r, c});
    h.bowl = null;
  },
  words: {
    hole: {
      bowl(h, [k, dr, dc]) {
        h.bowl = {k, dr: +dr, dc: +dc};
      },
    },
  },
};
return {default: exported};
})();
const module34 = (() => { // pieces/lockdown.js
// A hole with a golden rim (level 900 on). When its last cat has fallen it does not leave: it stays where it is as a
// golden plate, and is a wall from then on. hole.lockdown marks such a hole.
const {CELL} = module6;
const {outline, ring} = module9;

const GOLD = ['#ffd34d', '#8a5a00'];

const block = (game, h) => h.cells.forEach(([y, x]) => game.wall.add(h.r + y + ',' + (h.c + x)));

const exported = {
  name: 'lockdown-hole',
  applies: h => !!h.lockdown,
  prepare(game) {
    // A copy of a game has lost its set of walls.
    for (const h of game.b.holes) if (h.lockdown && h.gone) block(game, h);
  },
  holeClosed(game, j) {
    const h = game.b.holes[j];
    if (h.lockdown) block(game, h);
  },
  rim: h => (h.lockdown ? GOLD : ''),
  extras: board =>
    board.holes.flatMap((h, i) =>
      h.gone && h.lockdown
        ? [['p' + i, ring(h.cells, 0, GOLD[1]) + ring(h.cells, 3.9, GOLD[0]) + `<path d="${outline(h.cells, -13, 4, 12)}" fill="#ffe48a"/>`, h.c * CELL, h.r * CELL]]
        : [],
    ),
  words: {
    hole: {
      lockdown(h) {
        h.lockdown = true;
      },
    },
  },
};
return {default: exported};
})();
const module35 = (() => { // pieces/cheese-and-mouse.js
// A white plate with cheese over a hole, and the mouse it has to be brought to (level 1000). For the rules the mouse is
// a cat of colour 'm' ('M' for a black one, level 2276), and the plate is a hole of that colour that takes one and has the real hole as its next layer.
const {isMouse} = module6;
const {ring} = module9;

const MOUSE =
  '<g stroke="#4d515a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' +
  '<path d="M82 72q20 2 10-22" fill="none"/>' +
  '<circle cx="27" cy="40" r="15" fill="#fff"/><circle cx="66" cy="36" r="15" fill="#fff"/>' +
  '<ellipse cx="50" cy="65" rx="36" ry="27" fill="#fff"/></g>' +
  '<circle cx="27" cy="40" r="7" fill="#ffc3cf"/><circle cx="66" cy="36" r="7" fill="#ffc3cf"/>' +
  '<circle cx="34" cy="60" r="4" fill="#3b4a8c"/><circle cx="58" cy="60" r="4" fill="#3b4a8c"/>' +
  '<ellipse cx="25" cy="71" rx="7" ry="4" fill="#ffc3cf"/><ellipse cx="68" cy="71" rx="7" ry="4" fill="#ffc3cf"/>' +
  '<path d="M41 68l5 4 5-4" fill="none" stroke="#4d515a" stroke-width="3" stroke-linecap="round"/>';

const BLACK = MOUSE.replaceAll('fill="#fff"', 'fill="#4a4e57"').replaceAll('#4d515a', '#1f2228').replaceAll('#3b4a8c', '#f4f6f8');

const CHEESE =
  '<g stroke="#c9730f" stroke-width="3.500" stroke-linejoin="round"><path d="M-30-2L12-26Q30-18 30-2V22L-30 26Z" fill="#ffb627"/>' +
  '<path d="M-30-2L12-26Q30-18 30-2Z" fill="#ffd54a"/></g><circle cx="-14" cy="11" r="6" fill="#e8920f"/>' +
  '<circle cx="12" cy="13" r="4" fill="#e8920f"/><circle cx="17" cy="3" r="3" fill="#e8920f"/>';

const exported = {
  name: 'cheese-and-mouse',
  applies: h => isMouse(h.k),
  cover: (h, id, {centre: [x, y]}) =>
    isMouse(h.k)
      ? ring(h.cells, 0, h.k === 'M' ? '#1f2228' : '#7d848b') +
        ring(h.cells, 3.4, h.k === 'M' ? '#5a5e68' : '#ffffff') +
        ring(h.cells, 11, '#dfe3e6') +
        ring(h.cells, 14, '#fbfcfd') +
        `<g transform="translate(${x} ${y})">${CHEESE}</g>`
      : '',
  face: q => (q.k === 'm' ? MOUSE : q.k === 'M' ? BLACK : ''),
};
return {default: exported};
})();
const module36 = (() => { // pieces/index.js
// Every piece that can stand on a board, one file each. The file is named after the piece's page in content/pieces/.
//
// To add a piece: write its file, add it to PIECES, and write its page. Rules, drawing, the map notation, the
// "Levels with it" lists and the build's checks all follow from the file. A piece has a `name` and any of these:
//
//   Finding it
//     applies(hole)              is this hole such a piece? Enough for pieces that are a kind of hole
//     on(board)                  is the piece on this board? For all others
//   Rules (game.js)
//     prepare(game)              once, on the game's own copy of the board
//     holds(hole)                true while the hole cannot be dragged
//     blocksMove(hole, dr, dc)   true if it cannot go that way
//     bars(board, hole, r, c)   true if the hole may not go onto this cell of the floor
//     shut(hole)                 true while the hole takes no cat at all, so that every cat is in its way
//     keeps(cat)                 true while no hole can take this cat
//     refuses(hole, y, x, side)  true if no cat gets into cell y, x from that side
//     partners(board, i)         holes that move along with hole i
//     catTaken(game, cat)        a cat fell into any hole
//     hidden(hole)               how many cats it hides, which are not on the board yet
//     refill(hole)               a hole is full; true if it stays open for more
//     holeClosed(game, j)        a hole closed
//     holeFilled(game)           a hole closed, or one of its layers is full
//     lost(game)                 true if the player has lost, asked after each drag
//     tick(game)                 once a second while playing; true if the player has lost
//     ticks(board)               true if there is anything to count down
//   Drawing (draw/)
//     cover(hole, id)            the whole picture of a hole that looks nothing like one
//     ground(hole, id)           in place of the hole's inside and its number
//     rim(hole)                  ink of a second ring around the hole
//     inside(hole, layout)       on the ground, below the number
//     over(hole, layout)         on top of everything
//     held(cat)                  what a cat carries, also in a box
//     face(cat)                  the cat's picture, if not its colour's own (true for a hidden one); the first that gives one
//     onCat(cat)                 anything else on a cat that stands on the floor
//     margins(board, margins)    make room outside the board: {left, right, top, bottom}
//     floor(board)               on the floor, under everything else
//     extras(board, {cat})       more things to draw: [[key, svg, x, y], ...]; cat(q) draws a cat
//   Boxes of waiting cats
//     isBox(box)                 is it this kind of box?
//     doors(box), entry(box, door), alwaysOpen     where cats jump to, from which side, and if they also do unasked
//     drawBox(box, {cat, held}), offset(box)       the picture, and how many cells it stands off its own cell
//   Boards written as a map (map.js)
//     tile: {char, make()}       a letter of its own for the map
//     words: {hole, cat, line}   what the `set` lines understand
//
// The order is the order of drawing.
const colorPath = module8.default;
const barricade = module10.default;
const layer = module11.default;
const star = module13.default;
const sand = module14.default;
const sandcastle = module15.default;
const rope = module16.default;
const scratcher = module17.default;
const iceHole = module18.default;
const dynamite = module19.default;
const hiddenHole = module20.default;
const axisLock = module21.default;
const countAxisLock = module22.default;
const catGate = module23.default;
const keyAndLock = module24.default;
const combined = module25.default;
const box = module26.default;
const catTower = module27.default;
const angryCat = module28.default;
const extraTimeCat = module29.default;
const frozenCat = module30.default;
const rocat = module31.default;
const hiddenCat = module32.default;
const carrier = module33.default;
const lockdown = module34.default;
const cheese = module35.default;

const PIECES = [
  colorPath,
  barricade,
  layer,
  star,
  sand,
  sandcastle,
  rope,
  scratcher,
  iceHole,
  dynamite,
  hiddenHole,
  axisLock,
  countAxisLock,
  catGate,
  keyAndLock,
  combined,
  box,
  catTower,
  angryCat,
  extraTimeCat,
  frozenCat,
  rocat,
  hiddenCat,
  carrier,
  lockdown,
  cheese,
];

const found = new Map();
// All pieces' functions of that name. Kept, because the solver asks millions of times.
function hooks(name) {
  if (!found.has(name))
    found.set(
      name,
      PIECES.filter(p => p[name]).map(p => p[name]),
    );
  return found.get(name);
}
const boxKind = b => PIECES.find(p => p.isBox?.(b));
const piecesOn = board =>
  PIECES.filter(p => (p.on ? p.on(board) : board.holes.some(h => p.applies(h)))).map(p => p.name);
return {PIECES, hooks, boxKind, piecesOn};
})();
const module37 = (() => { // board/game.js
// The rules of the game, without any drawing. Also runs in node, where the build uses it to check every board.
//
// A board is plain data:
//   w, h      size in cells
//   walls     [[r, c], ...]
//   cats      [{r, c, k}, ...]             k is a colour letter, see constants.js
//   holes     [{r, c, cells, k, need}, ...] cells are [row, column] offsets from r, c; need is the number of cats it takes
//   boxes     [{r, c, queue: [{k}, ...]}, ...]
//   ties      [[hole, hole], ...]
// Pieces add their own fields to these. Each file in pieces/ describes the fields it adds.
const {SIDES, isMouse, sideOf} = module6;
const {BOOSTERS} = module7;
const {hooks, boxKind} = module36;

class Game {
  constructor(board) {
    const b = (this.b = structuredClone(board));
    b.walls ??= [];
    b.boxes ??= [];
    b.ties ??= [];
    b.cats ??= [];
    this.wall = new Set(b.walls.map(([r, c]) => r + ',' + c));
    b.holes.forEach(h => {
      h.layers ??= [];
    });
    for (const prepare of hooks('prepare')) prepare(this);
    b.holes.forEach(h => {
      h.need ??= h.sand ? 0 : h.cells.length;
    });
    // Every cat that fell into a hole since the drawing last looked: {k, j, r, c, from}.
    // j is the hole, r and c are the cell inside it, from is the direction it came from if it left a box.
    this.fell = [];
  }

  floor(r, c) {
    return r >= 0 && c >= 0 && r < this.b.h && c < this.b.w && !this.wall.has(r + ',' + c);
  }
  // Every hole, with those that a scratcher still hides: their numbers count down there too.
  get allHoles() {
    return this.b.holes.flatMap(h => [h, ...(h.under?.holes ?? [])]);
  }
  holeAt(r, c) {
    return this.b.holes.findIndex(h => !h.gone && h.cells.some(([y, x]) => y + h.r === r && x + h.c === c));
  }
  catAt(r, c) {
    return this.b.cats.find(q => !q.gone && q.r === r && q.c === c);
  }
  get left() {
    return (
      this.b.cats.filter(c => !c.gone).length +
      this.b.holes.filter(h => !h.gone && h.bowl).length +
      this.b.boxes.reduce((n, b) => n + b.queue.length, 0) +
      this.b.holes.reduce((n, h) => n + hooks('hidden').reduce((m, hidden) => m + hidden(h), 0), 0)
    );
  }

  // The hole and all others that move along with it.
  group(i) {
    const group = new Set([i]);
    for (const j of group) for (const partners of hooks('partners')) for (const o of partners(this.b, j)) group.add(o);
    return [...group].filter(j => !this.b.holes[j].gone);
  }

  stuck(i) {
    const h = this.b.holes[i];
    return !!h.gone || hooks('holds').some(holds => holds(h));
  }

  // Does the hole take cats now, if it is not sand and has the right colour?
  shut(h) {
    return hooks('shut').some(shut => shut(h));
  }

  // Can a cat fall into this cell of the hole when it comes in from `side`?
  open(h, y, x, side) {
    return !hooks('refuses').some(refuses => refuses(h, y, x, side));
  }

  // The hole whose bowl stands on this cell, or -1.
  bowlAt(r, c) {
    return this.b.holes.findIndex(h => !h.gone && h.bowl && h.r + h.bowl.dr === r && h.c + h.bowl.dc === c);
  }

  // The cat in a hole's bowl, as it is when it stands on (r, c). `bowl` says which hole it leaves.
  bowlCat(j, r, c) {
    const {dr, dc, ...cat} = this.b.holes[j].bowl;
    return {...cat, r, c, bowl: j};
  }

  // Moves a hole and its group by one cell. Returns false and changes nothing if something is in the way.
  // A cat in a bowl moves with its hole. It falls into the hole it reaches if that hole has its colour, whichever of the
  // two moves, and a fence on that side blocks it. Then its bowl goes.
  step(i, dr, dc) {
    const group = this.group(i),
      ahead = sideOf(dr, dc),
      caught = [];
    for (const j of group) {
      const h = this.b.holes[j];
      if (this.stuck(j) || hooks('blocksMove').some(blocks => blocks(h, dr, dc))) return false;
      let count = 0;
      for (const [y, x] of h.cells) {
        const r = h.r + y + dr,
          c = h.c + x + dc;
        if (!this.floor(r, c) || hooks('bars').some(bars => bars(this.b, h, r, c))) return false;
        const carried = this.bowlAt(r, c);
        if (carried >= 0 && !group.includes(carried)) {
          if (h.sand || this.b.holes[carried].bowl.k !== h.k || this.shut(h) || ++count > h.need || !this.open(h, y, x, ahead)) return false;
          caught.push([j, this.bowlCat(carried, r, c)]);
          continue;
        }
        const other = this.holeAt(r, c);
        if (other >= 0 && !group.includes(other)) return false;
        const cat = this.catAt(r, c);
        if (!cat) continue;
        if (h.sand || cat.k !== h.k || this.shut(h) || hooks('keeps').some(keeps => keeps(cat))) return false;
        if (++count > h.need || !this.open(h, y, x, ahead)) return false;
        caught.push([j, cat]);
      }
      if (h.bowl) {
        // The bowl itself: where it goes, a hole of its colour may take the cat, or it is blocked.
        const r = h.r + h.bowl.dr + dr,
          c = h.c + h.bowl.dc + dc;
        if (!this.floor(r, c) || hooks('bars').some(bars => bars(this.b, h, r, c))) return false;
        const other = this.holeAt(r, c);
        // A cell of the moving group is left by the same move, so the bowl may go where its own hole was.
        if (other >= 0 && group.includes(other)) continue;
        if (other >= 0) {
          const t = this.b.holes[other],
            cat = this.bowlCat(j, r, c);
          if (t.sand || cat.k !== t.k || this.shut(t) || caught.filter(([k]) => k === other).length >= t.need) return false;
          if (!this.open(t, r - t.r, c - t.c, ahead)) return false;
          caught.push([other, cat]);
        } else {
          const there = this.bowlAt(r, c);
          if (this.catAt(r, c) || (there >= 0 && !group.includes(there))) return false;
        }
      }
    }
    // Where each bowl was before this step: a hole that is full first leaves its cat there.
    for (const j of group) {
      const h = this.b.holes[j];
      if (h.bowl) h.bowlBefore = [h.r + h.bowl.dr, h.c + h.bowl.dc];
    }
    for (const j of group) {
      this.b.holes[j].r += dr;
      this.b.holes[j].c += dc;
    }
    // First, as a carrying hole that is full in this same step would put its cat on the floor as well.
    for (const [, cat] of caught) if (cat.bowl !== undefined) this.b.holes[cat.bowl].bowl = null;
    for (const [j, cat] of caught) {
      const h = this.b.holes[j];
      cat.gone = true;
      cat.by = j;
      this.fell.push({k: cat.k, j, r: cat.r - h.r, c: cat.c - h.c});
      this.took(j, cat);
    }
    for (const j of group) delete this.b.holes[j].bowlBefore;
    return true;
  }

  // Counts a cat for hole j. Returns true if that filled the hole, or its current layer.
  took(j, cat) {
    const h = this.b.holes[j];
    for (const catTaken of hooks('catTaken')) catTaken(this, cat);
    h.need--;
    if (h.need > 0) return false;
    if (!hooks('refill').some(refill => refill(h))) this.close(j);
    // The mouse of a cheese does not count as a full hole for ice, dynamite and the like.
    else if (!isMouse(cat.k)) this.filled();
    return true;
  }

  close(j) {
    this.b.holes[j].gone = true;
    for (const holeClosed of hooks('holeClosed')) holeClosed(this, j);
    this.filled();
  }

  // A hole closed, or one layer of it is full and the next has opened.
  filled() {
    for (const holeFilled of hooks('holeFilled')) holeFilled(this);
  }

  // Lets waiting cats jump out of boxes into the holes beside them, after the holes in `moved` came to rest.
  // pick(box, holes) is asked for the colour of a cat whose colour is not known.
  serve(moved, pick) {
    const fresh = new Set(moved);
    for (let again = true; again;) {
      again = false;
      for (const b of this.b.boxes) {
        const kind = boxKind(b),
          doors = kind.doors(b);
        while (b.queue.length) {
          const holeBehind = d => {
            const j = this.holeAt(...d),
              h = this.b.holes[j];
            return h && this.open(h, d[0] - h.r, d[1] - h.c, kind.entry(b, d)) ? j : -1;
          };
          const ready = j =>
            j >= 0 &&
            !this.stuck(j) &&
            !this.shut(this.b.holes[j]) &&
            !this.b.holes[j].sand &&
            this.b.holes[j].need > 0 &&
            (kind.alwaysOpen || fresh.has(j));
          const near = [...new Set(doors.map(holeBehind))]
            .filter(ready)
            .sort((x, y) => moved.includes(y) - moved.includes(x));
          const front = b.queue[0];
          if (!front.k && pick) front.k = pick(b, near) ?? '';
          const j = near.find(j => this.b.holes[j].k === front.k);
          if (j === undefined) break;
          const door = doors.find(d => this.holeAt(...d) === j),
            h = this.b.holes[j];
          this.fell.push({k: front.k, j, r: door[0] - h.r, c: door[1] - h.c, from: SIDES[kind.entry(b, door)]});
          b.queue.shift();
          again = true;
          // A hole that changed its layer only takes cats from boxes again after its next move.
          if (this.took(j, front)) fresh.delete(j);
        }
      }
    }
  }

  // Has the last drag lost the level?
  get lost() {
    return hooks('lost').some(lost => lost(this));
  }

  // One whole drag: a list of [row, column] steps, then the boxes. Returns false if it is blocked on the way or loses the level.
  drag(i, steps, pick) {
    const group = this.group(i);
    for (const [r, c] of steps) if (this.b.holes[i].gone || !this.step(i, r, c)) return false;
    this.serve(group, pick);
    return !this.lost;
  }

  // Uses a booster on a cell. Returns false if there is nothing it works on.
  use(booster, r, c) {
    return BOOSTERS[booster].use(this, r, c);
  }
}
return {Game};
})();
const module38 = (() => { // draw/cat.js
const {hooks} = module36;
const {picture} = module12;

const face = q => hooks('face').map(f => f(q)).find(Boolean) ?? picture(q.k[0]);

const held = q =>
  hooks('held')
    .map(held => held(q))
    .join('');
const drawCat = q =>
  `<g class="cat">${face(q)}${held(q)}${hooks('onCat')
    .map(onCat => onCat(q))
    .join('')}</g>`;
return {held, drawCat};
})();
const module39 = (() => { // draw/hole.js
const {CELL, inkOf} = module6;
const {hooks} = module36;
const {layoutOf, number, outline, ring} = module9;

const first = (name, ...args) => {
  for (const hook of hooks(name)) {
    const svg = hook(...args);
    if (svg) return svg;
  }
  return '';
};
const all = (name, ...args) =>
  hooks(name)
    .map(hook => hook(...args))
    .join('');

// A hole seen from above. Its walls are lit at the top; the dark ground is the same shape, moved down and blurred.
function openGround(h, id, layout) {
  const [fur, line, top, deep] = inkOf(h.k),
    rim = first('rim', h),
    edge = rim ? 6.4 : 0,
    wall = rim ? 17 : 11.7,
    [x, y] = layout.middle;
  return (
    `<defs><clipPath id="c${id}"><path d="${outline(h.cells, -wall, 1.5, 12)}"/></clipPath><filter id="f${id}" filterUnits="userSpaceOnUse" x="-60" y="-60" width="${x * 2 + 160}" height="${y * 2 + 160}"><feGaussianBlur stdDeviation="9 18"/></filter></defs>` +
    (rim ? ring(h.cells, 0, rim[1]) + ring(h.cells, 3.9, rim[0]) : '') +
    ring(h.cells, edge, line) +
    ring(h.cells, rim ? 8.8 : 3.8, fur) +
    ring(h.cells, wall, top) +
    `<g clip-path="url(#c${id})"><path d="${outline(h.cells, 1 - wall, 6)}" transform="translate(0 46)" fill="${deep}" filter="url(#f${id})"/></g>`
  );
}

// The number of cats still missing. It stands on the cell furthest down and right, or up and right if a fence is in the way.
function badge(h) {
  const corner = way => [...h.cells].sort((a, b) => way * (b[0] - a[0]) + b[1] - a[1] || b[1] - a[1])[0];
  const low = corner(1),
    fenced = h.gates?.some(([y, x, side]) => y === low[0] && x === low[1] && (side === 'down' || side === 'right'));
  const [r, c] = fenced ? corner(-1) : low,
    [fur, line] = inkOf(h.k);
  const x = (c + 1) * CELL - 47.7,
    y = fenced ? r * CELL + 0.3 : (r + 1) * CELL - 47.7;
  return `<rect x="${x + 1.7}" y="${y + 1.7}" width="44" height="44" rx="12" fill="${fur}" stroke="${line}" stroke-width="3.400"/>${number(x + 22.5, y + 37.5, h.need)}`;
}

// `id` must be unique on the page, because SVG clips and filters are found by id.
function drawHole(h, id = 'x') {
  const layout = layoutOf(h.cells),
    cover = first('cover', h, id, layout);
  if (cover) return cover;
  const ground =
    first('ground', h, id) ||
    openGround(h, id, layout) + all('inside', h, layout) + (h.need > 0 || h.gone ? badge(h) : '');
  return ground + all('over', h, layout);
}
return {drawHole};
})();
const module40 = (() => { // draw/scene.js
// Puts a whole board together.
const {CELL} = module6;
const {Game} = module37;
const {hooks, boxKind} = module36;
const {drawCat, held} = module38;
const {drawHole} = module39;
const {outline} = module9;

// Everything on the board that can move or change, from the lowest to the topmost: [key, svg, x, y].
// The first letter of the key tells what it is: h hole, c cat, b box. The number after it is its place in the board data.
function items(game, id) {
  const b = game.b;
  return [
    ...b.holes.flatMap((h, i) => (h.gone ? [] : [['h' + i, drawHole(h, id + i), h.c * CELL, h.r * CELL]])),
    ...hooks('extras').flatMap(extras => extras(b, {cat: drawCat})),
    ...b.cats.flatMap((q, i) => (q.gone ? [] : [['c' + i, drawCat(q), q.c * CELL, q.r * CELL]])),
    ...b.boxes.map((q, i) => {
      const kind = boxKind(q),
        [dr, dc] = kind.offset(q);
      return ['b' + i, kind.drawBox(q, {cat: drawCat, held}), (q.c + dc) * CELL, (q.r + dr) * CELL];
    }),
  ];
}

// What the pieces draw on the floor itself. It never changes.
const ground = board =>
  hooks('floor')
    .map(floor => floor(board))
    .join('');

// Wall colours for each kind of level: [front, edge, side].
const FRAME = {
  '': ['#60b3cf', '#135672', '#4393b7'],
  Hard: ['#9d60cf', '#4b1372', '#8742b7'],
  'Super Hard': ['#d1608b', '#731336', '#b9436c'],
};
function backdrop(game, kind = '') {
  const b = game.b,
    cells = [],
    [wall, edge, side] = FRAME[kind] ?? FRAME[''],
    // Sandcastles are walls to the rules, but they stand on the floor.
    castles = new Set((b.castles ?? []).map(q => q + '')),
    inside = new Set(b.walls.map(q => q + '').filter(q => !castles.has(q)));
  for (let r = 0; r < b.h; r++) for (let c = 0; c < b.w; c++) if (!inside.has(r + ',' + c)) cells.push([r, c]);
  const ring = outline(cells, 28, 28),
    at = (d, y, rest) => `<path d="${d}" transform="translate(0 ${y})" ${rest}/>`,
    line = `stroke="${edge}" stroke-width="6" stroke-linejoin="round"`;
  return (
    `<g fill="${edge}" fill-opacity=".085">${Array.from({length: 15}, (_, i) => 88 - i * 3)
      .map(y => at(ring, y, ''))
      .join('')}</g>` +
    at(ring, 9, `fill="${edge}" ${line}`) +
    at(ring, -9, `fill="${edge}" ${line}`) +
    at(ring, 8, `fill="${side}"`) +
    at(ring, 3, `fill="${wall}"`) +
    at(ring, -8, `fill="${wall}"`) +
    at(outline(cells, 3, 1, 16), -5, `fill="${side}"`) +
    at(outline(cells, 3, 1, 16), 0, `fill="${edge}"`) +
    at(outline(cells, 0, 1, 18), 0, 'fill="#fbe9df"') +
    cells
      .map(([r, c]) => `<rect x="${c * CELL + 3}" y="${r * CELL + 3}" width="94" height="94" rx="9" fill="#f3cfb7"/>`)
      .join('') +
    ground(b)
  );
}

// The part of the plane a board needs, as an SVG viewBox.
function view(b) {
  const m = {left: 40, right: 40, top: 44, bottom: 118};
  for (const margins of hooks('margins')) margins(b, m);
  return [-m.left, -m.top, b.w * CELL + m.left + m.right, b.h * CELL + m.top + m.bottom];
}

// A board as one picture, for tools that do not play on it.
function svg(board, {kind = '', id = 'x', label = 'A board', arrow = ''} = {}) {
  const g = new Game(board),
    v = view(board);
  return `<svg class="board" viewBox="${v.join(' ')}" role="img" aria-label="${label}">${backdrop(g, kind)}${items(
    g,
    id,
  )
    .map(([, s, x, y]) => `<g transform="translate(${x} ${y})">${s}</g>`)
    .join('')}${arrow}</svg>`;
}
return {items, ground, backdrop, view, svg};
})();
const module41 = (() => { // board/svg-element.js
function svgElement(tag, attributes = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const name in attributes) el.setAttribute(name, attributes[name]);
  return el;
}
return {svgElement};
})();
const module42 = (() => { // board/effects.js
// Animations of a board. The times are measured in a 30 fps recording of the game; the movements themselves are in
// styles/60-motion.css, which gets its times from here as CSS variables.
const {CELL, inkOf} = module6;
const {drawCat} = module38;
const {picture} = module12;
const {svgElement} = module41;
const {play} = module4;

// All in milliseconds.
const TRAIL = 300;
const SIT = 80,
  SLIDE = 170; // before the bow: a cat from the floor, a cat that comes out of a box
const BOW = 130;
const TUMBLE = 260,
  TUMBLE_PER_CELL = 90; // deeper holes take longer
const NEXT_FROM_BOX = 270; // between two cats out of the same box
const NEXT_VOICE = 170; // between two meows
const FULL = 300,
  CLOSE = 220; // a full hole shows its 0, then shrinks
const STARS = 1100;
const WIN = 2600;

const STAR_COLOURS = ['#ff8f86', '#8fd0fb', '#b99bf7', '#a4ee86', '#ffffff', '#fb9cdc'];
const STAR_SHAPE = 'M0-15 4.500-5 15-4 7 4 9 15 0 9-9 15-7 4-15-4-4.500-5Z';
const BURST_COLOURS = ['#ffe11a', '#ff5a3c', '#8fe04a'];
const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');

class Effects {
  // svg is the board; trails and top are the groups below and above its pieces; area is its viewBox.
  constructor({svg, trails, top, area, id}) {
    Object.assign(this, {svg, trails, top, area, id});
    this.temporary = new Set(); // elements that remove themselves, or go at once with clear()
    this.falls = 0;
    this.lastLanding = 0;
    this.nextVoice = 0;
  }

  clear() {
    this.temporary.forEach(el => el.remove());
    this.temporary.clear();
    this.lastLanding = 0;
  }

  // Runs start() after `wait` and removes the element `duration` later.
  temporarily(el, {wait = 0, duration, start}) {
    this.temporary.add(el);
    if (start) setTimeout(start, wait);
    setTimeout(() => {
      el.remove();
      this.temporary.delete(el);
    }, wait + duration);
  }

  // Are cats still falling into this hole?
  busy(node) {
    return node.landing > performance.now();
  }
  // Time until the last cat on the board has landed.
  remaining() {
    return Math.max(0, this.lastLanding - performance.now());
  }

  // Tints a cell that a hole just left.
  trail([r, c], k) {
    // The white of the game's white holes hardly shows on the floor.
    const strength = k[0] === 'w' ? 0.35 : 0.8;
    const el = svgElement('rect', {
      x: c * CELL + 3,
      y: r * CELL + 3,
      width: 94,
      height: 94,
      rx: 9,
      fill: inkOf(k)[0],
      class: 'trail',
      style: `--strength:${strength}`,
    });
    this.trails.append(el);
    this.temporarily(el, {duration: TRAIL});
  }

  // Shrinks a hole, or anything else that disappears, once no cat is falling into it any more.
  close(node) {
    const wait = this.busy(node) ? node.landing - performance.now() + FULL : 0;
    this.temporarily(node.el, {wait, duration: CLOSE, start: () => node.el.classList.add('gone')});
  }

  // A cat over a hole shuts its eyes, bows and tumbles down. `cat` is an entry of game.fell.
  fall(node, h, {k, r, c, from}) {
    if (!node) return;
    const now = performance.now();
    // Cats taken by one move fall together; cats out of a box wait for the one in front.
    const wait = from ? Math.max(0, (node.nextFromBox ?? 0) - now) : 0;
    if (from) node.nextFromBox = now + wait + NEXT_FROM_BOX;
    let floor = r;
    while (h.cells.some(q => q[0] === floor + 1 && q[1] === c)) floor++;
    const bow = wait + (from ? SLIDE : SIT),
      tumble = bow + BOW,
      duration = TUMBLE + (floor - r) * TUMBLE_PER_CELL;
    const clip = `${this.id}f${this.falls++}`,
      [dy, dx] = from ?? [0, 0];

    const el = svgElement('g', {
      class: 'fall',
      style: `--wait:${wait}ms;--bow:${bow}ms;--tumble:${tumble}ms;--duration:${duration}ms;--depth:${(floor - r + 1) * CELL}px;--from-x:${dx * 80}px;--from-y:${dy * 80}px`,
    });
    el.innerHTML =
      `<clipPath id="${clip}">${insideOf(h.cells)}</clipPath><g clip-path="url(#${clip})"><g transform="translate(${c * CELL} ${r * CELL})">` +
      `<g class="sit"><g>${drawCat({k})}</g></g><g class="bow">${picture('bow-' + k[0])}</g><g class="tumble">${picture('tumble-' + k[0])}</g></g></g>`;
    node.el.append(el);

    node.landing = Math.max(node.landing ?? 0, now + tumble + duration);
    this.lastLanding = Math.max(this.lastLanding, node.landing);
    this.lastCat = k[0];
    const voice = Math.max(now + tumble, this.nextVoice);
    this.nextVoice = voice + NEXT_VOICE;
    this.temporarily(el, {
      wait: tumble,
      duration,
      start: () => {
        play('cat', (voice - now - tumble) / 1000);
        this.stars(node, r, c);
      },
    });
  }

  // A few stars that fly up from a cell of a hole and drop.
  stars(node, r, c) {
    if (reducedMotion?.matches || !this.svg.isConnected) return;
    const hole = new DOMMatrix(getComputedStyle(node.el).transform),
      x = hole.e + c * CELL + 50,
      y = hole.f + r * CELL + 40;
    STAR_COLOURS.toSorted(() => Math.random() - 0.5)
      .slice(0, 4)
      .forEach((fill, i) => {
        const el = svgElement('path', {d: STAR_SHAPE, fill}),
          sideways = (Math.random() - 0.5) * 190,
          up = 260 + Math.random() * 260;
        const frames = Array.from({length: 11}, (_, n) => {
          const t = (n / 10) * (STARS / 1000);
          return {
            transform: `translate(${x + sideways * t}px,${y - up * t + 420 * t * t}px) rotate(${sideways * t}deg) scale(${Math.min(1, 0.35 + t * 2.5)})`,
            opacity: Math.min(0.95, (0.95 * (1.1 - t)) / 0.6),
          };
        });
        this.top.append(el);
        el.animate(frames, {duration: STARS, delay: 120 + i * 60, fill: 'both'});
        this.temporarily(el, {duration: STARS + 400});
      });
  }

  // The board goes dark: GREAT, fireworks, and the last cat jumps for joy.
  win() {
    const [left, top, width, height] = this.area,
      size = Math.min(width, height),
      middle = left + width / 2,
      clip = `${this.id}w`;
    const at = (x, y) => [middle + x * size, top + y * height];
    const frame = `<rect x="${left}" y="${top}" width="${width}" height="${height}" rx="24"`;
    const fireworks = [
      [-0.27, 0.34, 450],
      [0.26, 0.24, 700],
      [-0.1, 0.55, 1150],
      [0.3, 0.6, 1500],
    ]
      .map(([x, y, wait]) => firework(...at(x, y), size, wait))
      .join('');
    const el = svgElement('g', {class: 'win'});
    el.innerHTML =
      `${frame} class="dark"/>${fireworks}<clipPath id="${clip}">${frame}/></clipPath>` +
      `<g clip-path="url(#${clip})"><g transform="translate(${at(0, 0.56)}) scale(${size / 260})"><g class="jump" style="--from:${(height * 170) / size}px"><g transform="translate(-50 -50)">${picture('tumble-' + (this.lastCat ?? 'r'))}</g></g></g></g>` +
      `<g transform="translate(${at(0, 0.19)}) scale(${size / 620})"><text class="num word">GREAT</text></g>`;
    this.top.append(el);
    play('win');
    this.temporarily(el, {duration: WIN});
  }
}

// Clip shape for cats in a hole: open at the top, so that ears stick out, and closed at the lower edge.
function insideOf(cells) {
  const has = (r, c) => cells.some(q => q[0] === r && q[1] === c);
  return cells
    .map(([r, c]) => {
      const x = c * CELL + (has(r, c - 1) ? 0 : 5),
        width = has(r, c + 1) ? 100 : 90,
        height = has(r + 1, c) ? 160 : 152;
      return `<rect x="${x}" y="${r * CELL - 60}" width="${width}" height="${height}"/>`;
    })
    .join('');
}

// A rocket that rises to x, y and bursts there after `wait`.
function firework(x, y, size, wait) {
  const RAYS = 26,
    RISE = 420;
  const rays = Array.from(
    {length: RAYS},
    (_, i) =>
      `<g transform="rotate(${(i * 360) / RAYS + (i % 2) * 5})"><rect class="ray" y="-2.500" width="17" height="5" rx="2.500" fill="${BURST_COLOURS[i % 3]}" style="--wait:${wait}ms;--far:${size * (0.15 + (i % 2) * 0.05)}px"/></g>`,
  ).join('');
  return `<g transform="translate(${x} ${y})">${rays}</g><rect class="rocket" x="${x - 3}" y="${y}" width="6" height="${size * 0.13}" rx="3" fill="#ffe93b" style="--wait:${wait - RISE}ms;--far:${size * 0.5}px"/>`;
}
return {Effects};
})();
const module43 = (() => { // board/player.js
// A board on the page: shows a Game as SVG, keeps it up to date, and lets the visitor drag the holes.
const {CELL, isMouse} = module6;
const {Game} = module37;
const {hooks} = module36;
const {backdrop, items, view} = module40;
const {drawHole} = module39;
const {Effects} = module42;
const {svgElement} = module41;
const {play} = module4;

let count = 0;
const cellsOf = h => h.cells.map(([r, c]) => r + h.r + ',' + (c + h.c));

class Player {
  // Fills `el` with the board. done(state) is called after each move with 'moved', 'won' or 'lost'.
  constructor(el, board, {kind = '', interactive = true, label = 'A board to play with', done = () => {}} = {}) {
    Object.assign(this, {board, done, id: `p${count++}_`, booster: null});
    const area = view(board);
    el.innerHTML = `<svg class="board${interactive ? ' live' : ''}" viewBox="${area.join(' ')}" role="img" aria-label="${label}">${backdrop(new Game(board), kind)}</svg>`;
    this.svg = el.firstChild;
    // From the lowest to the topmost.
    const [trails, pieces, arrow, top] = ['trails', 'pieces', 'arrow', 'over'].map(name =>
      this.svg.appendChild(svgElement('g', {class: name})),
    );
    Object.assign(this, {
      pieces,
      arrowLayer: arrow,
      nodes: new Map(),
      effects: new Effects({svg: this.svg, trails, top, area, id: this.id}),
    });
    this.reset();
    if (interactive) this.listen();
  }

  reset() {
    this.show(new Game(this.board));
    this.over = false;
    this.stopClock();
  }

  // Shows another state of the board at once, without animation.
  show(game) {
    this.stop();
    this.game = game;
    this.sync(false);
  }

  // Brings the drawing in line with the game. With `lively`, the changes are animated the way the game does it.
  sync(lively = true) {
    const b = this.game.b,
      seen = new Set();
    if (!lively) this.effects.clear();
    else b.holes.forEach((h, i) => this.trail(h, this.nodes.get('h' + i)));

    for (const [key, svg, x, y] of items(this.game, this.id)) {
      seen.add(key);
      const node = this.nodes.get(key) ?? this.addNode(key);
      if (node.svg !== svg) {
        node.svg = svg;
        node.body.innerHTML = svg;
      }
      node.el.style.transform = `translate(${x}px,${y}px)`;
      if (key[0] === 'h') {
        const h = b.holes[key.slice(1)];
        node.k = h.k;
        node.cells = cellsOf(h);
      }
    }

    const fell = this.game.fell.splice(0);
    if (lively) for (const cat of fell.filter(q => !isMouse(q.k))) this.effects.fall(this.nodes.get('h' + cat.j), b.holes[cat.j], cat);

    for (const [key, node] of this.nodes) {
      if (seen.has(key)) continue;
      this.nodes.delete(key);
      this.removeNode(key, node, lively);
    }
    // Elements added later lie on top, so the order has to be restored when the set of pieces changed.
    const order = [...seen].join();
    if (this.order !== order) {
      this.order = order;
      for (const key of seen) this.pieces.append(this.nodes.get(key).el);
    }
  }

  addNode(key) {
    const el = svgElement('g', {'data-key': key}),
      node = {el, body: el.appendChild(svgElement('g'))};
    this.nodes.set(key, node);
    this.pieces.append(el);
    return node;
  }

  removeNode(key, node, lively) {
    const i = key.slice(1),
      caught = key[0] === 'c' && this.game.b.cats[i].by !== undefined;
    // A caught cat goes on as part of the falling animation in its hole.
    if (!lively || caught) return node.el.remove();
    if (key[0] === 'h' && this.effects.busy(node)) {
      const h = this.game.b.holes[i];
      node.el.style.transform = `translate(${h.c * CELL}px,${h.r * CELL}px)`;
      node.body.innerHTML = drawHole({...h, k: node.k, need: 0}, this.id + i);
    }
    this.effects.close(node);
  }

  trail(h, node) {
    if (!node || h.sand) return;
    const here = new Set(h.gone ? node.cells : cellsOf(h));
    for (const cell of node.cells) if (!here.has(cell)) this.effects.trail(cell.split(','), node.k);
  }

  // Plays one drag of a solution cell by cell, starting from `game`. Calls then() when the hole has arrived.
  run(game, {h, d: steps}, then) {
    this.stop();
    this.game = new Game(game.b);
    this.sync();
    const group = this.game.group(h),
      pace = Math.min(65, 620 / steps.length);
    let i = 0;
    play('tap');
    this.timer = setInterval(() => {
      if (i < steps.length && !this.game.b.holes[h].gone && this.game.step(h, ...steps[i++])) return this.sync();
      this.stop();
      this.game.serve(group);
      this.sync();
      play('drop');
      this.celebrate();
      then();
    }, pace);
  }

  stop() {
    clearInterval(this.timer);
  }

  // If the board is clear, waits for the last cat to land and shows the win.
  celebrate(then = () => {}) {
    if (this.game.left) return;
    const game = this.game;
    setTimeout(() => {
      if (this.game !== game || !this.svg.isConnected) return;
      this.effects.win();
      then();
    }, this.effects.remaining() + 350);
  }

  afterMove() {
    this.sync();
    if (this.game.lost) {
      this.over = true;
      this.stopClock();
      return this.done('lost');
    }
    if (this.game.left) return this.done('moved');
    this.over = true;
    this.stopClock();
    this.celebrate(() => this.done('won'));
  }

  // Pieces with a countdown only start to count after the first move.
  startClock() {
    if (this.clock || !hooks('ticks').some(ticks => ticks(this.game.b))) return;
    this.clock = setInterval(() => {
      if (this.over || !this.svg.isConnected) return this.stopClock();
      if (
        hooks('tick')
          .map(tick => tick(this.game))
          .some(Boolean)
      ) {
        this.over = true;
        this.done('lost');
      }
      this.sync();
    }, 1000);
  }

  stopClock() {
    clearInterval(this.clock);
    this.clock = null;
  }

  // The next tap on the board uses this booster. used() is called when it hit something.
  aim(booster, used) {
    this.booster = booster && {name: booster, used};
  }

  // Where a pointer event is on the board, as fractional [row, column].
  cellAt(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM().inverse());
    return [p.y / CELL, p.x / CELL];
  }

  listen() {
    let held = null;
    this.svg.addEventListener('pointerdown', e => {
      if (this.over) return;
      const [r, c] = this.cellAt(e).map(Math.floor);
      if (this.booster) return this.useBooster(r, c);
      const i = this.game.holeAt(r, c);
      if (i < 0) return;
      e.preventDefault();
      this.svg.setPointerCapture(e.pointerId);
      const {el} = this.nodes.get('h' + i);
      if (this.game.stuck(i)) return shake(el);
      const h = this.game.b.holes[i];
      held = {i, group: this.game.group(i), r: r - h.r, c: c - h.c, moved: false};
      el.classList.add('held');
      play('tap');
    });
    this.svg.addEventListener('pointermove', e => {
      if (!held || this.over) return;
      if (this.follow(held, this.cellAt(e))) {
        held.moved = true;
        this.startClock();
      }
    });
    const drop = () => {
      if (!held) return;
      this.nodes.get('h' + held.i)?.el.classList.remove('held');
      play('drop');
      if (held.moved) {
        this.game.serve(held.group);
        this.afterMove();
      }
      held = null;
    };
    this.svg.addEventListener('pointerup', drop);
    this.svg.addEventListener('pointercancel', drop);
  }

  // Moves the held hole towards the pointer, a cell at a time, along the longer way first. True if it moved.
  follow(held, [r, c]) {
    const h = this.game.b.holes[held.i];
    let moved = false;
    // The limit only matters if the pointer jumps right across the board between two events.
    for (let n = 0; n < 12 && !h.gone; n++) {
      const dy = r - 0.5 - (h.r + held.r),
        dx = c - 0.5 - (h.c + held.c),
        ways = [];
      // A little more than half a cell, so that a hole does not flicker between two places.
      if (Math.abs(dy) > 0.55) ways.push([Math.abs(dy), Math.sign(dy), 0]);
      if (Math.abs(dx) > 0.55) ways.push([Math.abs(dx), 0, Math.sign(dx)]);
      if (!ways.sort((a, b) => b[0] - a[0]).some(([, y, x]) => this.game.step(held.i, y, x))) break;
      moved = true;
      this.sync();
    }
    return moved;
  }

  useBooster(r, c) {
    const {name, used} = this.booster;
    if (!this.game.use(name, r, c)) return;
    this.booster = null;
    this.afterMove();
    used?.();
  }

  // Draws the way of the next drag over the board: a list of [row, column] points, or nothing to remove it.
  arrow(points) {
    if (!points) {
      this.arrowLayer.innerHTML = '';
      return;
    }
    const d = 'M' + points.map(p => `${p[1] * CELL} ${p[0] * CELL}`).join('L'),
      head = `${this.id}m`;
    const line = (colour, width, rest = '') =>
      `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${rest}/>`;
    this.arrowLayer.innerHTML =
      `<defs><marker id="${head}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.200" markerHeight="3.200" orient="auto"><path d="M1 0 10 5 1 10Z" fill="#fff" stroke="#123" stroke-width="1"/></marker></defs>` +
      line('#12303f', 19) +
      line('#fff', 11, ` marker-end="url(#${head})"`) +
      `<circle cx="${points[0][1] * CELL}" cy="${points[0][0] * CELL}" r="15" fill="#fff" stroke="#12303f" stroke-width="5"/>`;
  }
}

function shake(el) {
  el.classList.remove('no');
  el.getBoundingClientRect(); // makes the browser notice the removal, so that the animation starts again
  el.classList.add('no');
}
return {Player};
})();
const module44 = (() => { // board/map.js
// Reads boards written as a small map in the front matter of an entry. CONTRIBUTING.md explains the notation to authors.
const {PIECES} = module36;

const TILES = new Map(PIECES.filter(p => p.tile).map(p => [p.tile.char, p.tile.make]));
const wordsFor = what => Object.assign({}, ...PIECES.map(p => p.words?.[what]));
const LINES = wordsFor('line');
const ON_HOLE = {
  ...wordsFor('hole'),
  need(h, [n]) {
    h.need = +n;
  },
};
const ON_CAT = wordsFor('cat');

const place = text => text.split(',').map(Number);
// Cats waiting in a box: "r" red, "r*" starry red, "g+y" green with a yellow key.
const queue = words =>
  words.map(w => ({k: w[0] + (w.includes('*') ? '*' : ''), ...(w.includes('+') ? {key: w[w.indexOf('+') + 1]} : {})}));

function parseMap({map, set = []}) {
  const lines = map.replace(/^\n+|\n+$/g, '').split('\n'),
    w = Math.max(...lines.map(l => l.length)),
    rows = lines.map(l => l.padEnd(w, '#'));
  const board = {w, h: rows.length, walls: [], cats: [], holes: [], boxes: [], ties: []},
    seen = new Set();
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch === '#') board.walls.push([r, c]);
      else if (/[a-z]/.test(ch)) board.cats.push({r, c, k: ch});
      else if ((/[A-Z]/.test(ch) || TILES.has(ch)) && !seen.has(r + ',' + c)) {
        const shape = connected(rows, r, c, seen),
          r0 = Math.min(...shape.map(q => q[0])),
          c0 = Math.min(...shape.map(q => q[1]));
        const cells = shape.map(([y, x]) => [y - r0, x - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        board.holes.push({r: r0, c: c0, cells, k: TILES.has(ch) ? 'w' : ch.toLowerCase(), ...TILES.get(ch)?.()});
      }
    }),
  );

  const holeOn = text => {
    const [r, c] = place(text),
      i = board.holes.findIndex(h => h.cells.some(q => q[0] + h.r === r && q[1] + h.c === c));
    if (i < 0) throw Error('no hole there');
    return i;
  };
  const catOn = text => board.cats.find(q => q.r + ',' + q.c === text) ?? fail('no cat there');
  for (const line of set) {
    const [what, where, ...rest] = line.trim().split(/\s+/);
    try {
      if (what === 'hole')
        (ON_HOLE[rest[0]] ?? fail(`unknown word '${rest[0]}'`))(board.holes[holeOn(where)], rest.slice(1));
      else if (what === 'cat') (ON_CAT[rest[0]] ?? fail(`unknown word '${rest[0]}'`))(catOn(where), rest.slice(1));
      else (LINES[what] ?? fail(`unknown word '${what}'`))(board, where, rest, {holeOn, place, queue});
    } catch (e) {
      throw Error(`cannot read the line '${line}': ${e.message}`);
    }
  }
  return board;
}

function fail(message) {
  throw Error(message);
}

// All cells with the same letter that hang together with this one.
function connected(rows, r, c, seen) {
  const shape = [],
    todo = [[r, c]];
  while (todo.length) {
    const [y, x] = todo.pop();
    if (seen.has(y + ',' + x) || rows[y]?.[x] !== rows[r][c]) continue;
    seen.add(y + ',' + x);
    shape.push([y, x]);
    todo.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
  }
  return shape;
}
return {parseMap};
})();
const module45 = (() => { // board/index.js
// What the pages, the build and the tools use of the board code.
const {NAMES, isMouse} = module6;
const {Game} = module37;
const {Player} = module43;
const {BOOSTERS} = module7;
const {piecesOn} = module36;
const {parseMap} = module44;
const {ground, items, svg} = module40;
return {NAMES, isMouse, Game, Player, BOOSTERS, piecesOn, parseMap, ground, items, svg};
})();
const module46 = (() => { // site/demo.js
// The boards to play with on the pages of the entries.
const {$, $$} = module0;
const {BOOSTERS, Player} = module45;

// A demo that is over (won or lost) starts again by itself after this many milliseconds, for the next reader.
const AGAIN_AFTER = 4000;

function initDemos() {
  $$('.demo').forEach(demo);
}

function demo(el) {
  const hint = $('.hint', el),
    text = hint.innerHTML,
    use = $('.use', el),
    {booster} = el.dataset;
  let timer = 0;
  const player = new Player($('.stage', el), JSON.parse(el.dataset.board), {
    done(state) {
      el.classList.toggle('won', state === 'won');
      if (state === 'won') hint.textContent = 'Great! Every cat is home.';
      if (state === 'lost')
        hint.textContent = player.game.lost
          ? 'Boom! Too many other holes were full. Start again and fill the one with dynamite sooner.'
          : 'Out of time! An angry cat waited too long. Start again and take it first.';
      if (state === 'won' || state === 'lost') timer = setTimeout(restart, AGAIN_AFTER);
    },
  });
  const aiming = on => {
    el.classList.toggle('aim', on);
  };
  use?.addEventListener('click', () => {
    player.aim(booster, () => {
      aiming(false);
      if (!player.over) hint.textContent = 'Good. Now clear the board.';
    });
    aiming(true);
    use.disabled = true;
    hint.textContent = BOOSTERS[booster].aim;
  });
  const restart = () => {
    clearTimeout(timer);
    player.aim(null);
    player.reset();
    aiming(false);
    if (use) use.disabled = false;
    el.classList.remove('won');
    hint.innerHTML = text;
  };
  $('.again', el).addEventListener('click', restart);
}
return {initDemos};
})();
const module47 = (() => { // site/level-list.js
// The filters on the page with all levels. The chosen ones are kept in the address, so that a filtered list can be shared.
const {$, $$} = module0;

function initLevelList() {
  if (!$('#grid')) return;
  const levels = $$('#grid a'),
    buttons = $$('.filter button'),
    count = $('#count'),
    hint = count.textContent;
  const pressed = b => b.getAttribute('aria-pressed') === 'true';
  const chosen = key => buttons.filter(b => b.dataset[key] && pressed(b)).map(b => b.dataset[key]);

  const apply = () => {
    const kinds = chosen('kind'),
      pieces = chosen('piece');
    // Any of the kinds, but all of the pieces.
    const fits = a =>
      (!kinds.length || kinds.includes(a.dataset.kind)) && pieces.every(p => a.dataset.pieces.split(' ').includes(p));
    for (const a of levels) a.hidden = !fits(a);
    const n = levels.filter(a => !a.hidden).length;
    count.textContent =
      kinds.length || pieces.length
        ? `${n} level${n === 1 ? '' : 's'}${pieces.length > 1 ? ' with all of these' : ''}`
        : hint;
    history.replaceState(null, '', '#' + [...kinds, ...pieces].map(encodeURIComponent).join('+'));
  };

  const wanted = fromAddress();
  for (const b of buttons) {
    if (wanted.includes(b.dataset.piece ?? b.dataset.kind)) b.setAttribute('aria-pressed', 'true');
    b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', !pressed(b));
      apply();
    });
  }
  if (buttons.some(pressed)) apply();
}

function fromAddress() {
  try {
    return location.hash.slice(1).split('+').map(decodeURIComponent);
  } catch {
    return [];
  } // a mangled link
}
return {initLevelList};
})();
const module48 = (() => { // site/level.js
// The page of one level: steps through the solution, or lets the visitor play the board.
const {$, $$} = module0;
const {Game, NAMES, Player, isMouse} = module45;

const PAUSE = 1100; // ms between two steps of "Play"
// After the last step, the replay goes back to the start by itself after this many milliseconds.
const AGAIN_AFTER = 4000;

function initLevel() {
  const data = $('#level-data');
  if (!data) return;
  const {board, kind, solution} = JSON.parse(data.textContent);
  const stage = $('#solve .stage'),
    viewer = new Player(stage, board, {kind, interactive: false, label: 'The board of this level'});
  const steps = solution ? stepper(viewer, board, solution) : null,
    panel = $('.steps'),
    button = $('#mine');
  panel.hidden = !steps;

  const toSolution = steps ? 'Back to the solution' : 'Put it away';
  let own = null;
  button.addEventListener('click', () => {
    if (own) {
      own.stopClock();
      own = null;
      stage.replaceChildren(viewer.svg);
    } else {
      steps?.settle();
      const say = {won: `Great! ${toSolution}`, lost: `Out of time! ${toSolution}`, moved: toSolution};
      own = new Player(stage, board, {
        kind,
        done: state => {
          button.textContent = own.game.lost ? `Boom! ${toSolution}` : say[state];
        },
      });
    }
    panel.hidden = !steps || !!own;
    button.textContent = own ? toSolution : 'Try it yourself';
  });
  addEventListener('keydown', e => {
    if (own || !steps || document.activeElement.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') steps.next();
    if (e.key === 'ArrowLeft') steps.back();
  });
}

function stepper(viewer, board, solution) {
  const {states, texts} = replay(board, solution),
    now = $('#now'),
    slider = $('#at'),
    list = $('#list'),
    run = $('#run'),
    back = $('#back'),
    next = $('#next');
  const last = solution.length;
  let step = 0,
    timer = null,
    again = 0;

  const arrow = () => viewer.arrow(solution[step]?.p);
  const label = () => {
    now.innerHTML =
      step < last
        ? `<small>Step ${step + 1} of ${last}</small><br>${texts[step].icon}${texts[step].what}`
        : 'Great! Every cat is home.';
    slider.value = step;
    back.disabled = step === 0;
    next.disabled = step === last;
    $$('li', list).forEach((li, i) => li.classList.toggle('on', i === step));
  };
  const jump = n => {
    step = Math.max(0, Math.min(n, last));
    viewer.show(states[step]);
    arrow();
    label();
  };
  const forward = () => {
    if (step === last) return;
    viewer.arrow();
    viewer.run(states[step], solution[step], arrow);
    step++;
    label();
  };
  const pause = () => {
    clearInterval(timer);
    clearTimeout(again);
    timer = null;
    run.textContent = 'Play';
  };

  list.innerHTML = texts.map(t => `<li>${t.icon}${t.what}${t.result}</li>`).join('');
  list.insertAdjacentHTML(
    'beforebegin',
    '<h2 id="steps">Every step</h2><p>The number is how many cells to drag. One line is one drag, round the corners without letting go.</p>',
  );
  list.addEventListener('click', e => {
    const i = $$('li', list).indexOf(e.target.closest('li'));
    if (i >= 0) {
      pause();
      jump(i);
      $('#solve').scrollIntoView({block: 'start'});
    }
  });
  slider.max = last;
  slider.addEventListener('input', () => {
    pause();
    jump(+slider.value);
  });
  run.addEventListener('click', () => {
    clearTimeout(again);
    if (timer) return pause();
    if (step === last) jump(0);
    run.textContent = 'Pause';
    timer = setInterval(() => {
      forward();
      if (step === last) {
        pause();
        again = setTimeout(() => jump(0), AGAIN_AFTER);
      }
    }, PAUSE);
  });

  const steps = {
    next() {
      pause();
      forward();
    },
    back() {
      pause();
      jump(step - 1);
    },
    settle() {
      pause();
      jump(step);
    },
  };
  next.addEventListener('click', steps.next);
  back.addEventListener('click', steps.back);
  jump(0);
  return steps;
}

// The board before every step and after the last one, and what to say about each step.
function replay(board, solution) {
  const states = [new Game(board)],
    texts = [];
  for (const {h, d} of solution) {
    const game = new Game(states.at(-1).b),
      hole = game.b.holes[h],
      {k, sand} = hole,
      plate = isMouse(k), // a cheese-covered hole
      mice = () => game.b.cats.filter(q => isMouse(q.k) && !q.gone).length,
      before = game.left,
      miceBefore = mice();
    game.drag(h, d);
    const mouse = miceBefore - mice(),
      cats = before - game.left - mouse,
      name = NAMES[k[0]],
      got = [mouse ? 'the mouse' : '', cats ? `${cats} cat${cats > 1 ? 's' : ''}` : ''].filter(Boolean);
    states.push(game);
    texts.push({
      icon: sand || plate ? '' : `<img src="img/cat-${k[0]}.svg?v=3b035239" alt="">`,
      what: `${sand ? 'Sand' : plate ? (k === 'M' ? 'Cheese plate of the black mouse' : 'Cheese plate') : k[1] ? `Starry ${name}` : name[0].toUpperCase() + name.slice(1)}: ${wayInWords(d)}`,
      result: got.length ? ` (${got.join(', ')}${hole.gone ? ', done' : ''})` : '',
    });
  }
  return {states, texts};
}

// [[-1, 0], [-1, 0], [0, 1]] becomes "up 2, right 1".
function wayInWords(steps) {
  const out = [];
  for (const [r, c] of steps) {
    const word = r < 0 ? 'up' : r > 0 ? 'down' : c < 0 ? 'left' : 'right',
      last = out.at(-1);
    if (last?.word === word) last.cells++;
    else out.push({word, cells: 1});
  }
  return out.map(({word, cells}) => `${word} ${cells}`).join(', ');
}
return {initLevel};
})();
const module49 = (() => { // site/index.js
// The script of every page. Each part looks for its own elements and does nothing on pages without them.
const {initSearch} = module2;
const {initMenu} = module3;
const {initSound} = module5;
const {initDemos} = module46;
const {initLevelList} = module47;
const {initLevel} = module48;

initSearch();
initMenu();
initSound();
initDemos();
initLevelList();
initLevel();
return {};
})();
})();
