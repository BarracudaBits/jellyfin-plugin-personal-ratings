using PersonalRatings;
using System.Text.Json;

void Check(bool ok,string name)
{
    if (!ok) throw new Exception(name);
    Console.WriteLine("PASS " + name);
}
Entry Row(int i,double? score) => new(i.ToString(),"Movie "+i,2019,"Movie",score,null,null,null);
var entries=Enumerable.Range(1,25001).Select(i=>Row(i,i==25001?10:i%2==0?7.5:null)).ToArray();
JsonElement Query(Selection q)=>JsonSerializer.SerializeToElement(q.Page(entries));
var top=Query(new Selection(Limit:10));
Check(top.GetProperty("Rows")[0].GetProperty("Id").GetString()=="25001","Global ranking past row 20000");
Check(top.GetProperty("Histogram")[7].GetInt32()==12500,"Distribution");
Check(Query(new Selection(Status:"unrated")).GetProperty("Total").GetInt32()==12500,"Unrated");
Check(Query(new Selection(Min:7.5,Max:7.5,Offset:12495)).GetProperty("Rows").GetArrayLength()==5,"Inclusive range and last page");
Check(Query(new Selection(Search:"movie 25001")).GetProperty("Total").GetInt32()==1,"Case-insensitive search");
Check(!new Selection(Min:9,Max:7).Valid && !new Selection(Limit:501).Valid,"Invalid queries");
Check(EndpointsController.ValidScore(null) && EndpointsController.ValidScore(8.7) && !EndpointsController.ValidScore(8.72) && !EndpointsController.ValidScore(11),"Rating bounds and precision");
Check(new Preferences().Valid() && !new Preferences(Color:"red").Valid() && !new Preferences(Step:2).Valid(),"Preferences");
Check(new Preferences().Corner=="top-left" && new Preferences(Corner:"top-right").Valid(),"Default poster badge and existing corner choice");
