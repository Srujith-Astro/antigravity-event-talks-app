import os
import re
import requests
import logging
from datetime import datetime
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

app = Flask(__name__)

# Constants
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "releases_cache.json"

# In-memory cache for speed
_cache = {
    "data": None,
    "last_fetched": None
}

def clean_text(text):
    """Clean extra whitespaces and newlines from text."""
    if not text:
        return ""
    # Replace multiple spaces/newlines with single ones
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def parse_feed_content(xml_content):
    """
    Parses the BigQuery Release notes Atom XML feed and splits
    each date entry into individual updates based on <h3> tags.
    """
    soup = BeautifulSoup(xml_content, 'xml')
    entries = []
    
    feed_entries = soup.find_all('entry')
    logging.info(f"Found {len(feed_entries)} entries in the feed.")

    for entry_idx, entry in enumerate(feed_entries):
        title = entry.find('title').text if entry.find('title') else 'Unknown Date'
        updated = entry.find('updated').text if entry.find('updated') else ''
        
        # Link to the specific release note section
        link_elem = entry.find('link', rel='alternate') or entry.find('link')
        link = link_elem['href'] if link_elem and 'href' in link_elem.attrs else 'https://cloud.google.com/bigquery/docs/release-notes'
        
        content_elem = entry.find('content')
        if not content_elem:
            continue
            
        html_content = content_elem.text
        content_soup = BeautifulSoup(html_content, 'html.parser')
        
        # We want to split the HTML content by <h3> headers (e.g. <h3>Feature</h3>)
        current_type = 'General'
        current_elements = []
        sections = []
        
        # Iterate over the parsed elements inside the content
        for child in content_soup.contents:
            if child.name == 'h3':
                # Save the accumulated section before starting a new one
                if current_elements:
                    sections.append({
                        'type': current_type,
                        'html_parts': list(current_elements)
                    })
                current_type = child.get_text().strip()
                current_elements = []
            else:
                # Accumulate the sibling tags/text
                current_elements.append(child)
                
        # Append the final section
        if current_elements or (not sections and current_type):
            sections.append({
                'type': current_type,
                'html_parts': list(current_elements)
            })
            
        # Format individual updates
        for sec_idx, sec in enumerate(sections):
            # Construct HTML string
            section_html = "".join(str(el) for el in sec['html_parts'])
            
            # Extract plain text
            sec_soup = BeautifulSoup(section_html, 'html.parser')
            plain_text = clean_text(sec_soup.get_text())
            
            # Skip empty sections
            if not plain_text:
                continue
                
            # Create a unique ID
            date_slug = re.sub(r'[^a-zA-Z0-9]', '_', title).lower()
            type_slug = re.sub(r'[^a-zA-Z0-9]', '_', sec['type']).lower()
            unique_id = f"bq_{date_slug}_{type_slug}_{sec_idx}"
            
            entries.append({
                'id': unique_id,
                'date': title,
                'updated_raw': updated,
                'type': sec['type'],
                'html': section_html.strip(),
                'text': plain_text,
                'link': f"{link}#{title.replace(' ', '_')}" if '#' not in link else link
            })
            
    return entries

def fetch_and_cache(force=False):
    """Fetch from network or return cached data."""
    global _cache
    
    if not force and _cache["data"] is not None:
        logging.info("Returning in-memory cached release notes.")
        return _cache["data"], _cache["last_fetched"], False
        
    try:
        logging.info(f"Fetching feed from {FEED_URL}")
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36'
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        parsed_entries = parse_feed_content(response.content)
        
        # Update cache
        _cache["data"] = parsed_entries
        _cache["last_fetched"] = datetime.now().isoformat()
        
        return _cache["data"], _cache["last_fetched"], True
    except Exception as e:
        logging.error(f"Error fetching feed: {str(e)}")
        # Fall back to cache if network request fails
        if _cache["data"] is not None:
            logging.info("Network request failed. Falling back to cache.")
            return _cache["data"], _cache["last_fetched"], False
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases', methods=['GET'])
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        releases, last_updated, is_new = fetch_and_cache(force=force_refresh)
        return jsonify({
            'success': True,
            'releases': releases,
            'last_updated': last_updated,
            'refreshed_live': is_new
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    # Run the server on port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)
