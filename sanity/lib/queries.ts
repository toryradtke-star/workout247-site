import { defineQuery } from 'next-sanity'

/**
 * Shared shape for anywhere both towns are listed. `singlePrice` is the
 * lowest monthly rate on that town's single membership, so the figure on
 * the header, footer, and town cards can never drift from the plan data.
 */
const LOCATION_SUMMARY = /* groq */ `
  name,
  "slug": slug.current,
  streetAddress,
  cityStateZip,
  phoneDisplay,
  phoneTel,
  mapUrl,
  "singlePrice": math::min(
    *[_type == "membershipPlan" && location._ref == ^._id && tier == "single"][0].terms[].monthlyPrice
  )
`

export const SITE_QUERY = defineQuery(/* groq */ `{
  "locations": *[_type == "location"] | order(displayOrder asc){ ${LOCATION_SUMMARY} },
  "settings": *[_id == "siteSettings"][0]{
    militaryDiscountPercent,
    militaryDiscountTerms,
    footerNote,
    copyrightName,
    replacementKeyFee
  }
}`)

export const HOME_QUERY = defineQuery(/* groq */ `{
  "locations": *[_type == "location"] | order(displayOrder asc){ ${LOCATION_SUMMARY} },
  "settings": *[_id == "siteSettings"][0]{
    militaryDiscountPercent,
    militaryDiscountTerms
  },
  "joiningFeeSingle": *[_type == "membershipPlan" && tier == "single"][0].joiningFee,
  "joiningFeeCouple": *[_type == "membershipPlan" && tier == "couple"][0].joiningFee,
  "photos": *[_type == "location" && slug.current == "osakis"][0]{
    heroPhoto,
    floorPhotoPrimary,
    floorPhotoSecondary
  }
}`)

/** Everything the /join form needs, and what /api/join checks answers against. */
export const JOIN_QUERY = defineQuery(/* groq */ `{
  "locations": *[_type == "location"] | order(displayOrder asc){
    name,
    "slug": slug.current,
    streetAddress,
    cityStateZip,
    phoneDisplay,
    phoneTel,
    specialOffer,
    "plans": *[_type == "membershipPlan" && location._ref == ^._id]{
      tier,
      label,
      joiningFee,
      terms[]{ _key, months, monthlyPrice }
    }
  },
  "settings": *[_id == "siteSettings"][0]{ militaryDiscountPercent, replacementKeyFee }
}`)

export const LOCATION_SLUGS_QUERY = defineQuery(/* groq */ `
  *[_type == "location" && defined(slug.current)].slug.current
`)

export const LOCATION_QUERY = defineQuery(/* groq */ `{
  "location": *[_type == "location" && slug.current == $slug][0]{
    name,
    "slug": slug.current,
    streetAddress,
    cityStateZip,
    phoneDisplay,
    phoneTel,
    mapUrl,
    geo,
    priceHeading,
    intro,
    equipment,
    maintenanceNote,
    heroPhoto,
    floorPhotoPrimary,
    floorPhotoSecondary,
    specialOffer,
    metaTitle,
    metaDescription,
    "plans": *[_type == "membershipPlan" && location._ref == ^._id]{
      tier,
      label,
      joiningFee,
      terms[]{ _key, months, monthlyPrice, signupUrl }
    },
    "faqOverrides": faqOverrides[]{ _key, "entryId": entry._ref, answer }
  },
  "other": *[_type == "location" && slug.current != $slug][0]{
    name,
    "slug": slug.current,
    "singlePrice": math::min(
      *[_type == "membershipPlan" && location._ref == ^._id && tier == "single"][0].terms[].monthlyPrice
    )
  },
  "faq": *[_type == "faqEntry"] | order(order asc){ _id, question, answer, order },
  "settings": *[_id == "siteSettings"][0]{
    termsIntro,
    terms[]{ _key, months, blurb, isRecommended, kicker },
    replacementKeyFee,
    militaryDiscountPercent,
    militaryDiscountTerms
  }
}`)

export const ABOUT_QUERY = defineQuery(/* groq */ `{
  "page": *[_type == "page" && slug.current == "about"][0]{
    heroHeading, heroLede, body, metaTitle, metaDescription
  },
  "locations": *[_type == "location"] | order(displayOrder asc){
    name,
    "slug": slug.current,
    aboutBlurb,
    floorPhotoPrimary,
    floorPhotoSecondary
  }
}`)

export const CONTACT_QUERY = defineQuery(/* groq */ `{
  "page": *[_type == "page" && slug.current == "contact"][0]{
    heroHeading, heroLede, body, metaTitle, metaDescription
  },
  "locations": *[_type == "location"] | order(displayOrder asc){
    name,
    "slug": slug.current,
    streetAddress,
    cityStateZip,
    phoneDisplay,
    phoneTel,
    mapUrl
  }
}`)

/**
 * Resolves the contact-form recipient server-side. The browser only ever
 * sends a town name; the address it maps to is never accepted from the
 * client, so a crafted request can't redirect messages elsewhere.
 */
export const CONTACT_RECIPIENT_QUERY = defineQuery(/* groq */ `
  *[_type == "location" && name == $town][0]{ name, contactEmail }
`)

export const POSTS_QUERY = defineQuery(/* groq */ `
  *[_type == "post" && defined(slug.current)] | order(publishedAt desc){
    title,
    "slug": slug.current,
    publishedAt,
    excerpt,
    mainImage,
    "town": location->name
  }
`)

export const POST_SLUGS_QUERY = defineQuery(/* groq */ `
  *[_type == "post" && defined(slug.current)]{ "slug": slug.current, publishedAt }
`)

export const POST_QUERY = defineQuery(/* groq */ `
  *[_type == "post" && slug.current == $slug][0]{
    title,
    "slug": slug.current,
    publishedAt,
    _updatedAt,
    excerpt,
    mainImage,
    body,
    faq[]{ _key, question, answer },
    metaTitle,
    metaDescription,
    ogImage,
    "town": location->{ name, "slug": slug.current }
  }
`)
