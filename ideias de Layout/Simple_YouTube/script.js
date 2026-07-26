const App = {
    searchOptions: {
        apiKey: "AIzaSyCnBJYr7M-PYbSTh04JxF-1SyOwRovaRAQ",
        maxResults: 5,
        api: function (q) {
            return (
                "https://www.googleapis.com/youtube/v3/search?part=snippet&q=" +
                q +
                "&maxResults=" +
                App.searchOptions.maxResults +
                "&type=video&key=" +
                App.searchOptions.apiKey
            );
        }
    },
    result: document.getElementsByClassName("result")[0],
    searchInput: document.getElementsByClassName("search-input")[0],
    search: function () {
        let q = this.searchInput.value;
        if (q.length >= 1) {
            fetch(App.searchOptions.api(q))
                .then((resp) => resp.json())
                .then((data) => {
                    let result = "";
                    data.items.forEach(function (item) {
                        result =
                            result +
                            "<div class='item'><img src='" +
                            item.snippet.thumbnails.default.url +
                            "' /><div class='detail'><h4>" +
                            item.snippet.title +
                            "</h4><p>" +
                            item.snippet.description +
                            "</p></div></div>";
                    });
                    App.result.innerHTML = result;
                })
                .catch((error) => {
                    console.log(error);
                });
        }
    }
};
