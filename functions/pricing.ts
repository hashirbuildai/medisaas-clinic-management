export const onRequest: PagesFunction = async ({ request }) => {
  const url = new URL(request.url);
  return Response.redirect(`${url.origin}/#/pricing`, 302);
};




