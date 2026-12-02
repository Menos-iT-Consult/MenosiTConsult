function filterBlogsForViewer(blogs, authenticated, requestedStatus) {
  if (requestedStatus) {
    return blogs.filter(blog => blog.status === requestedStatus);
  }
  return authenticated ? blogs : blogs.filter(blog => blog.status === 'published');
}

function canReadBlog(blog, authenticated) {
  return authenticated || blog.status === 'published';
}

module.exports = { filterBlogsForViewer, canReadBlog };
